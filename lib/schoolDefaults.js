// 급식·시간표에서 서버와 브라우저가 같이 쓰는 기본값과 날짜 계산.

export const DEFAULT_SCHOOL = { office: "K10", code: "7852025", name: "세연중학교", level: "중학교", region: "강원특별자치도" };
export const DEFAULT_GRADE = "1";
export const DEFAULT_CLASS = "1";

// 한국 시간 기준 오늘 (YYYY-MM-DD)
export function todayKST() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

export const ymd = (iso) => iso.replaceAll("-", "");

// 학년도는 3월에 시작합니다 (1·2월은 지난 학년도)
export function schoolYear(iso) {
  const [y, m] = iso.split("-").map(Number);
  return m < 3 ? y - 1 : y;
}
