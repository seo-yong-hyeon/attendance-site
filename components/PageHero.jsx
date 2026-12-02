// 각 기능 페이지 윗부분 — 파스텔 배경 위에 이모지 + 큰 제목 + 한 줄 설명, 그 아래에 내용이 옵니다.
const TINTS = {
  blue: "bg-sky-100",
  pink: "bg-pink-100",
  violet: "bg-violet-100",
  green: "bg-emerald-100",
  amber: "bg-amber-100",
};

const WIDTHS = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
  full: "max-w-7xl",
};

export default function PageHero({ emoji, title, subtitle, tint = "blue", width = "xl", children }) {
  return (
    <section className={`min-h-[calc(100vh-4rem)] ${TINTS[tint]} pb-16`}>
      <div className="mx-auto max-w-3xl px-4 pb-8 pt-10 text-center sm:pt-14">
        <h1 className="flex items-center justify-center gap-2 text-[26px] font-bold tracking-tight text-slate-900 sm:text-[30px]">
          {emoji && <span aria-hidden>{emoji}</span>}
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-[15px] text-slate-600">{subtitle}</p>}
      </div>
      <div className={`mx-auto ${WIDTHS[width]} px-4 sm:px-6`}>{children}</div>
    </section>
  );
}
