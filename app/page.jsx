import PageHero from "../components/PageHero";
import LoginHome from "../components/LoginHome";
import SchoolInfo from "../components/schoolinfo/SchoolInfo";
import { getClasses, getMeals, getTimetable } from "../lib/neis";
import { DEFAULT_CLASS, DEFAULT_GRADE, DEFAULT_SCHOOL, schoolYear, todayKST, ymd } from "../lib/schoolDefaults";

// 첫 화면 = 로그인. 학생은 학번, 선생님·관리자는 아이디로 들어옵니다.
// 기본 학교의 오늘 급식·시간표는 서버가 미리 가져와서, 열자마자 채워진 화면으로 보냅니다 (10분마다 새로 만듦).
export const revalidate = 600;

export default async function Page() {
  const initial = await loadInitial();
  return (
    <PageHero emoji="🔑" title="로그인" subtitle="학생은 학번으로, 선생님은 아이디로 로그인합니다." tint="blue">
      <LoginHome />
      {/* 로그인 여부와 상관없이 보이는 오늘의 급식·시간표 */}
      <SchoolInfo initial={initial} />
    </PageHero>
  );
}

async function loadInitial() {
  const date = todayKST();
  const s = DEFAULT_SCHOOL;
  const year = schoolYear(date);
  // 교육청 서버가 느리거나 안 되면 미리 채우지 않고, 화면에서 다시 불러오게 둔다
  const [meals, classes, timetable] = await Promise.all([
    getMeals(s.office, s.code, ymd(date)).catch(() => null),
    getClasses(s.office, s.code, year, DEFAULT_GRADE).catch(() => null),
    getTimetable(s.office, s.code, s.level, year, DEFAULT_GRADE, DEFAULT_CLASS, ymd(date)).catch(() => null),
  ]);
  return { date, school: s, grade: DEFAULT_GRADE, cls: DEFAULT_CLASS, meals, classes, timetable };
}
