import Link from "next/link";
import PageHero from "../../components/PageHero";
import { GAMES } from "../../components/games/games";

export const metadata = {
  title: "게임",
  description: "수업 시간에 쓰는 교육용 게임 모음. 코딩 타자연습 등.",
  alternates: { canonical: "/games" },
};

export default function GamesPage() {
  return (
    <PageHero emoji="🎮" title="게임" subtitle="수업 시간에 하는 교육용 게임입니다." tint="violet" width="xl">
      <div className="grid gap-4 sm:grid-cols-2">
        {GAMES.map((g) => (
          <Link
            key={g.href}
            href={g.href}
            className="group rounded-3xl bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.08)] ring-1 ring-transparent transition hover:-translate-y-0.5 hover:ring-indigo-300"
          >
            <span className="text-4xl" aria-hidden>
              {g.emoji}
            </span>
            <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-indigo-600">{g.title}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">{g.desc}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {g.tags.map((t) => (
                <span key={t} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-600">
                  {t}
                </span>
              ))}
            </div>
          </Link>
        ))}
        <div className="flex items-center justify-center rounded-3xl border-2 border-dashed border-violet-200 p-6 text-sm text-violet-400">
          새 게임 준비 중
        </div>
      </div>
    </PageHero>
  );
}
