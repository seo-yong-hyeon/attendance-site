// 교육청 NEIS 에서 학교·급식·시간표를 가져오는 중계 API. 실제 조회는 lib/neis.js.
// 브라우저가 직접 부르지 않고 여기를 거치는 이유: 인증키를 숨기고, 결과를 잠시 캐시하기 위해서.
//
//   GET /api/neis?kind=schools&q=세연
//   GET /api/neis?kind=meal&office=K10&school=7852025&date=20261203
//   GET /api/neis?kind=classes&office=K10&school=7852025&year=2026&grade=1
//   GET /api/neis?kind=timetable&office=K10&school=7852025&level=중학교&year=2026&grade=1&class=1&date=20261203

import { getClasses, getMeals, getTimetable, searchSchools } from "../../../lib/neis";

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
      return json({ schools: await searchSchools(q) }, 86400);
    }

    if (!okCode(office) || !okCode(school)) return bad("학교 정보가 올바르지 않습니다.");

    if (kind === "meal") {
      if (!okNum(date)) return bad("날짜가 올바르지 않습니다.");
      return json({ meals: await getMeals(office, school, date) }, 3600);
    }

    if (kind === "classes") {
      const year = p.get("year") || "";
      const grade = p.get("grade") || "";
      if (!okNum(year) || !okNum(grade)) return bad("학년도·학년이 올바르지 않습니다.");
      return json({ classes: await getClasses(office, school, year, grade) }, 86400);
    }

    if (kind === "timetable") {
      const year = p.get("year") || "";
      const grade = p.get("grade") || "";
      const cls = p.get("class") || "";
      if (!okNum(date) || !okNum(year) || !okNum(grade) || !/^[\w가-힣]{1,10}$/.test(cls)) return bad("시간표 조건이 올바르지 않습니다.");
      return json(await getTimetable(office, school, p.get("level"), year, grade, cls, date), 3600);
    }

    return bad("알 수 없는 요청입니다.");
  } catch {
    return Response.json({ error: "교육청 서버에서 정보를 가져오지 못했습니다. 잠시 뒤 다시 시도해 주세요." }, { status: 502 });
  }
}

function json(data, maxAge) {
  return Response.json(data, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` } });
}
