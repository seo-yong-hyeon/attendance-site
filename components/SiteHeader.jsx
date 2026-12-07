"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 상단 탭 목록입니다. 새 기능 페이지를 만들면 여기에 한 줄 추가하면 탭이 생깁니다.
export const SITE_TABS = [
  { href: "/", label: "로그인" },
  { href: "/coding", label: "실습 코딩" },
  { href: "/placement", label: "반편성" },
  { href: "/monitor", label: "화면 모니터" },
  { href: "/notes", label: "공유 메모" },
  { href: "/exam", label: "수행평가" },
  { href: "/games", label: "게임" },
];

function isActive(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export default function SiteHeader() {
  const pathname = usePathname() || "/";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
            c
          </span>
          <span className="text-[17px] font-extrabold tracking-tight text-slate-900">
            comedu
          </span>
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {SITE_TABS.map((t) => (
            <TabLink key={t.href} tab={t} active={isActive(pathname, t.href)} />
          ))}
        </nav>
      </div>

      {/* 휴대폰에서는 탭을 아래 줄에 두고 옆으로 밀어서 봅니다. */}
      <nav className="flex gap-1 overflow-x-auto px-4 pb-2.5 sm:hidden">
        {SITE_TABS.map((t) => (
          <TabLink key={t.href} tab={t} active={isActive(pathname, t.href)} />
        ))}
      </nav>
    </header>
  );
}

function TabLink({ tab, active }) {
  return (
    <Link
      href={tab.href}
      className={`shrink-0 rounded-lg px-3.5 py-2 text-[15px] font-semibold transition ${
        active
          ? "bg-indigo-50 text-indigo-600"
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
      }`}
    >
      {tab.label}
    </Link>
  );
}
