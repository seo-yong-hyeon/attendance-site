"use client";

import Link from "next/link";
import { LogOut } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import PasswordChangeButton from "./PasswordChangeModal";

// 로그인한 선생님·학생이 보는 화면: 내 정보, 비밀번호 바꾸기, 로그아웃, 자주 쓰는 탭 바로가기.
const LINKS = {
  teacher: [
    { href: "/coding", emoji: "💻", label: "실습 코딩" },
    { href: "/notes", emoji: "📝", label: "공유 메모", note: "여기서 메모를 쓰고 파일을 올릴 수 있습니다" },
    { href: "/exam/manage", emoji: "✍️", label: "수행평가", note: "문제를 만들고 학생 제출을 확인합니다" },
    { href: "/monitor", emoji: "🖥️", label: "화면 모니터" },
    { href: "/placement", emoji: "🗂️", label: "반편성" },
  ],
  student: [
    { href: "/coding", emoji: "💻", label: "실습 코딩" },
    { href: "/notes", emoji: "📝", label: "공유 메모" },
  ],
};

export default function AccountHome({ who }) {
  const isStudent = who.kind === "student";
  const title = isStudent ? who.student.name || who.student.student_code : who.profile?.name || who.profile?.login_id || "선생님";
  const sub = isStudent
    ? [who.student.classes?.name, `학번 ${who.student.student_code}`].filter(Boolean).join(" · ")
    : `선생님 · 아이디 ${who.profile?.login_id || who.email}`;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-3xl bg-white px-6 pb-6 pt-6 shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
        <p className="text-sm font-medium text-indigo-500">{isStudent ? "학생" : "선생님"}으로 로그인했습니다</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{sub}</p>

        <div className="mt-5 flex gap-5 border-t border-slate-100 pt-4">
          <PasswordChangeButton numeric={isStudent} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900" />
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
          >
            <LogOut size={14} /> 로그아웃
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {LINKS[isStudent ? "student" : "teacher"].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="rounded-2xl bg-white px-4 py-4 shadow-sm ring-1 ring-slate-100 transition hover:ring-indigo-300"
          >
            <span className="text-2xl" aria-hidden>
              {l.emoji}
            </span>
            <p className="mt-1 font-semibold text-slate-800">{l.label}</p>
            {l.note && <p className="mt-0.5 text-xs leading-snug text-slate-400">{l.note}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
