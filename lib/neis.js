// 교육청 NEIS 교육정보 개방 포털(open.neis.go.kr) 조회. 서버에서만 씁니다 (인증키를 숨기기 위해).
// /api/neis 와 첫 화면(app/page.jsx)이 함께 씁니다.
// 인증키(NEIS_API_KEY)가 없으면 NEIS 가 한 번에 5건까지만 줍니다 (시간표 뒤 교시가 잘림).

const BASE = "https://open.neis.go.kr/hub/";
const TIMETABLE_SERVICE = { 초등학교: "elsTimetable", 중학교: "misTimetable", 고등학교: "hisTimetable" };

// NEIS 응답: { 서비스이름: [ { head: [{list_total_count}, {RESULT}] }, { row: [...] } ] }
// 자료가 없으면 { RESULT: { CODE: "INFO-200" } }
async function neis(service, params, size) {
  const key = process.env.NEIS_API_KEY || "";
  const url = new URL(BASE + service);
  url.search = new URLSearchParams({ Type: "json", pIndex: "1", pSize: String(size), ...(key ? { KEY: key } : {}), ...params });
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

export async function searchSchools(q) {
  const { rows } = await neis("schoolInfo", { SCHUL_NM: q }, 20);
  return rows.map((r) => ({
    office: r.ATPT_OFCDC_SC_CODE,
    officeName: r.ATPT_OFCDC_SC_NM,
    code: r.SD_SCHUL_CODE,
    name: r.SCHUL_NM,
    level: r.SCHUL_KND_SC_NM,
    region: r.LCTN_SC_NM,
    address: r.ORG_RDNMA,
  }));
}

// date: YYYYMMDD
export async function getMeals(office, school, date) {
  const { rows } = await neis("mealServiceDietInfo", { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, MLSV_YMD: date }, 5);
  return rows.map((r) => ({
    type: r.MMEAL_SC_NM, // 조식 / 중식 / 석식
    // "콩나물밥 (5.16)<br/>유부국 (5)" → ["콩나물밥", "유부국"] (괄호 속 숫자는 알레르기 정보)
    dishes: String(r.DDISH_NM || "")
      .split(/<br\s*\/?>/i)
      .map((d) => d.replace(/\s*\([\d.\s]*\)\s*$/, "").trim())
      .filter(Boolean),
    calories: r.CAL_INFO || "",
  }));
}

export async function getClasses(office, school, year, grade) {
  const { rows } = await neis("classInfo", { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, AY: String(year), GRADE: String(grade) }, 50);
  return [...new Set(rows.map((r) => String(r.CLASS_NM)))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
}

export async function getTimetable(office, school, level, year, grade, cls, date) {
  const service = TIMETABLE_SERVICE[level] || "hisTimetable";
  const { rows, total } = await neis(
    service,
    { ATPT_OFCDC_SC_CODE: office, SD_SCHUL_CODE: school, AY: String(year), GRADE: String(grade), CLASS_NM: String(cls), ALL_TI_YMD: date },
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
  return { periods, truncated: total > rows.length };
}
