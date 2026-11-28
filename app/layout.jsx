import "./globals.css";
import SiteHeader from "../components/SiteHeader";

export const metadata = {
  title: "세연중학교",
  description: "자동출결 · 실습 코딩 · 반편성",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/pretendard/1.3.9/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="bg-white text-slate-900 antialiased">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
