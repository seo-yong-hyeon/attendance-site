// 사이트 이름·주소·설명. 검색엔진(구글·네이버)과 링크 미리보기에 쓰입니다.
// comedu.app 은 www.comedu.app 으로 넘어가므로 대표 주소는 www 입니다.
export const SITE_URL = "https://www.comedu.app";
export const SITE_NAME = "comedu";
export const SITE_TITLE = "comedu - 수업 도구 모음";
export const SITE_DESCRIPTION =
  "comedu(comedu.app)는 학교 수업에서 쓰는 도구 모음입니다. 브라우저에서 바로 하는 Python·C 실습 코딩, 선생님이 올린 코드와 파일을 받는 공유 메모, 반편성, 컴퓨터실 화면 모니터를 제공합니다.";

// 네이버 서치어드바이저 사이트 소유 확인 코드 (공개 값이라 코드에 둡니다)
export const NAVER_SITE_VERIFICATION = "27d972e646ef7314b65d35fcd79f42dfacae67b6";

// 검색 결과에 나오는 페이지 목록 (sitemap.xml)
export const PUBLIC_PAGES = [
  { path: "/", priority: 1 },
  { path: "/coding", priority: 0.9 },
  { path: "/notes", priority: 0.9 },
  { path: "/games", priority: 0.7 },
  { path: "/games/typing", priority: 0.8 },
  { path: "/placement", priority: 0.6 },
  { path: "/monitor", priority: 0.6 },
];
