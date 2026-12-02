import { PUBLIC_PAGES, SITE_URL } from "../lib/site";

// /sitemap.xml — 구글·네이버에 "이 페이지들을 찾아 가세요" 하고 알려 주는 목록
export default function sitemap() {
  return PUBLIC_PAGES.map((p) => ({
    url: SITE_URL + p.path,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: p.priority,
  }));
}
