// 교육청 NEIS 교육정보 개방 포털(open.neis.go.kr)에서 학교·급식·시간표를 가져오는 중계 API.
// 브라우저가 직접 부르지 않고 여기를 거치는 이유: 인증키를 숨기고, 결과를 잠시 캐시하기 위해서.
// 인증키(NEIS_API_KEY)가 없으면 NEIS 가 한 번에 5건까지만 줍니다 (시간표 6교시 이후가 잘림).
//
//   GET /api/neis?kind=schools&q=세연
//   GET /api/neis?kind=meal&office=K10&school=7852025&date=20261203
//   GET /api/neis?kind=classes&office=K10&school=7852025&year=2026&grade=1
//   GET /api/neis?kind=timetable&office=K10&school=7852025&level=중학교&year=2026&grade=1&class=1&date=20261203

const BASE = "https://open.neis.go.kr/hub/";
const KEY = process.env.NEIS_API_KEY || "";

const TIMETABLE_SERVICE = { 초등학교: "elsTimetable", 중학교: "misTimetable", 고등학교: "hisTimetable" };

export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const kind = p.get("kind");
  const office = p.get("office") || "";
  const school = p.get("school") || "";
  const date = p.get("date") || "";

  const bad = (m) => Response.json({ error: m }, { status: 400 });
  const okCode = (v) => /^[A-Za-z0-9]{1,12}$/.test(v);
  const okNum = (v) => /^\d{1,8}$/.test(v);

  try {
    if (kind === "schools") {
      const q = (p.get("q") || "").trim();
      if (q.length < 2 || q.length > 30) return bad("학교 이름을 두 글자 이상 입력해 주세요.");
      const { rows } = await neis("schoolInfo", { SCHUL_NM: q }, 20);
      return json({
        schools: rows.map((r) => ({
          office: r.ATPT_OFCDC_SC_CODE,
          officeName: r.ATPT_OFCDC_SC_NM,
          code: r.SD_SCHUL_CODE,
          name: r.SCHUL_NM,
          level: r.SCHUL_KND_SC_NM,
          region: r.LCTN_SC_NM,
          address: r.ORG_RDNMA,
        })),
      }, 86400);
    }

    if (!okCode(office) || !okCode(school)) return bad("학교 정보가 올바르지 않습니다.");

    if (kind === "meal") {
      if (!okNum(date)) return bad("날짜가 올바르지 않습니다.");
      const { rows } = await neis("mealServiceDietInfo", { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, MLSV_YMD: date }, 5);
      return json({
        meals: rows.map((r) => ({
          type: r.MMEAL_SC_NM, // 조식 / 중식 / 석식
          // "콩나물밥 (5.16)<br/>유부국 (5)" → ["콩나물밥", "유부국"] (괄호 속 숫자는 알레르기 정보)
          dishes: String(r.DDISH_NM || "")
            .split(/<br\s*\/?>/i)
            .map((d) => d.replace(/\s*\([\d.\s]*\)\s*$/, "").trim())
            .filter(Boolean),
          calories: r.CAL_INFO || "",
        })),
      }, 3600);
    }

    if (kind === "classes") {
      const year = p.get("year") || "";
      const grade = p.get("grade") || "";
      if (!okNum(year) || !okNum(grade)) return bad("학년도·학년이 올바르지 않습니다.");
      const { rows } = await neis("classInfo", { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, AY: year, GRADE: grade }, 50);
      const classes = [...new Set(rows.map((r) => String(r.CLASS_NM)))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
      return json({ classes }, 86400);
    }

    if (kind === "timetable") {
      const service = TIMETABLE_SERVICE[p.get("level")] || "hisTimetable";
      const year = p.get("year") || "";
      const grade = p.get("grade") || "";
      const cls = p.get("class") || "";
      if (!okNum(date) || !okNum(year) || !okNum(grade) || !/^[\w가-힣]{1,10}$/.test(cls)) return bad("시간표 조건이 올바르지 않습니다.");
      const { rows, total } = await neis(
        service,
        { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, AY: year, GRADE: grade, CLASS_NM: cls, ALL_TI_YMD: date },
        20
      );
      // NEIS 는 같은 교시를 두 번 주기도 합니다. 교시마다 하나로 모으고, 과목이 여러 개면 " / " 로 잇습니다 (분반 수업 등).
      const byPeriod = new Map();
      rows.forEach((r) => {
        const period = Number(r.PERIO);
        const subject = String(r.ITRT_CNTNT || "").replace(/^-+$/, "").trim();
        if (!byPeriod.has(period)) byPeriod.set(period, []);
        if (subject && !byPeriod.get(period).includes(subject)) byPeriod.get(period).push(subject);
      });
      const periods = [...byPeriod.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([period, subjects]) => ({ period, subject: subjects.join(" / ") }));
      return json({ periods, truncated: total > rows.length }, 3600);
    }

    return bad("알 수 없는 요청입니다.");
  } catch (e) {
    return Response.json({ error: "교육청 서버에서 정보를 가져오지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 502 });
  }
}

// NEIS 응답: { 서비스이름: [ { head: [{list_total_count}, {RESULT}] }, { row: [...] } ] }
// 자료가 없으면 { RESULT: { CODE: "INFO-200" } }
async function neis(service, params, size) {
  const url = new URL(BASE + service);
  url.search = new URLSearchParams({ Type: "json", pIndex: "1", pSize: String(size), ...(KEY ? { KEY } : {}), ...params });
  const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("NEIS " + res.status);
  const data = await res.json();
  const body = data[service];
  if (!body) {
    if (data.RESULT?.CODE === "INFO-200") return { rows: [], total: 0 }; // 해당 자료 없음
    throw new Error(data.RESULT?.MESSAGE || "NEIS 오류");
  }
  const total = Number(body[0]?.head?.[0]?.list_total_count || 0);
  return { rows: body[1]?.row || [], total };
}

function json(data, maxAge) {
  return Response.json(data, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` } });
}
