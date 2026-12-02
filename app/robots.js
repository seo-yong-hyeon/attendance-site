import { SITE_URL } from "../lib/site";

// /robots.txt — 검색엔진이 읽어도 되는 곳과 sitemap 위치. 서버 API 는 검색에 나올 필요가 없습니다.
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: SITE_URL + "/sitemap.xml",
    host: SITE_URL,
  };
}
