import Link from "next/link";
import PageHero from "../components/PageHero";

export const metadata = {
  title: "페이지를 찾을 수 없습니다",
  robots: { index: false },
};

// 없는 주소로 들어왔을 때
export default function NotFound() {
  return (
    <PageHero emoji="🧭" title="페이지를 찾을 수 없습니다" subtitle="주소가 바뀌었거나 없는 페이지입니다." tint="blue" width="md">
      <div className="rounded-3xl bg-white px-6 py-7 text-center shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
        <p className="text-sm leading-6 text-slate-600">아래에서 가려던 곳을 골라 주세요.</p>
        <div className="mt-5 grid grid-cols-2 gap-2 text-sm font-semibold">
          {[
            ["/", "🔑 로그인"],
            ["/coding", "💻 실습 코딩"],
            ["/notes", "📝 공유 메모"],
            ["/placement", "🗂️ 반편성"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="rounded-xl bg-slate-50 px-3 py-3 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </PageHero>
  );
}
