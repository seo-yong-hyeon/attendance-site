import "./globals.css";
import SiteHeader from "../components/SiteHeader";
import { NAVER_SITE_VERIFICATION, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "../lib/site";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s - ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["comedu", "comedu.app", "코메듀", "실습 코딩", "파이썬", "C언어", "공유 메모", "반편성", "화면 모니터", "정보 수업"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "ko_KR",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true },
  // 검색엔진 사이트 소유 확인. 구글은 DNS(TXT)로 확인했고, 필요하면 환경 변수 GOOGLE_SITE_VERIFICATION 으로도 넣을 수 있습니다.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    other: { "naver-site-verification": NAVER_SITE_VERIFICATION },
  },
};

// 구글이 검색 결과에 사이트 이름을 "comedu" 로 보여 주도록 알려 줍니다.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  alternateName: ["comedu.app", "코메듀"],
  url: SITE_URL + "/",
  description: SITE_DESCRIPTION,
  inLanguage: "ko",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/pretendard/1.3.9/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      </head>
      <body className="bg-white text-slate-900 antialiased">
        <SiteHeader />
        {children}
        <footer className="border-t border-slate-100 bg-white px-4 py-6 text-center text-xs leading-relaxed text-slate-400">
          <p>
            <b className="text-slate-500">comedu</b> · comedu.app — 학교 수업용 실습 코딩 · 공유 메모 · 반편성 · 화면 모니터
          </p>
        </footer>
      </body>
    </html>
  );
}
