"use client";

import { useEffect, useState } from "react";
import { GraduationCap, User } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import {
  studentEmail,
  teacherEmail,
  MIN_PIN,
  studentExists,
  claimStudentByCode,
} from "../lib/db";

export default function AuthGate({ children }) {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
      setSession(s)
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  if (session === undefined)
    return (
      <div className="py-16 text-center text-sm text-slate-500">불러오는 중…</div>
    );

  if (!session) return <LoginScreen />;
  return children;
}

function LoginScreen() {
  const [role, setRole] = useState("student");

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="overflow-hidden rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
        <div className="flex">
          {[
            { id: "student", label: "학생", icon: GraduationCap },
            { id: "teacher", label: "선생님", icon: User },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRole(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 py-4 text-[15px] font-semibold transition ${
                role === t.id
                  ? "bg-white text-slate-900"
                  : "bg-indigo-50 text-slate-400 hover:text-slate-600"
              }`}
            >
              <t.icon size={16} />
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 pt-7">
          {role === "student" ? <StudentLogin /> : <TeacherLogin />}
        </div>
      </div>
    </div>
  );
}

function Field(props) {
  return (
    <input
      {...props}
      className="mb-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[15px] outline-none transition focus:border-indigo-300 focus:bg-white"
    />
  );
}

function StudentLogin() {
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMsg("");
    const email = studentEmail(code.trim());

    try {
      if (!(await studentExists(code.trim()))) {
        throw new Error("등록되지 않은 학번입니다. 선생님께 문의하세요.");
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: pin,
      });
      if (error) throw new Error("비밀번호가 맞지 않습니다.");

      await claimStudentByCode(code.trim());
    } catch (e) {
      setMsg(e.message);
      await supabase.auth.signOut();
    } finally {
      setBusy(false);
    }
  }

  const ready = code.trim().length >= 4 && pin.length >= MIN_PIN;

  return (
    <>
      <Field
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        placeholder="학번 (예: 1101)"
        inputMode="numeric"
        maxLength={10}
      />
      <Field
        type="password"
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && ready && submit()}
        placeholder="비밀번호 (처음엔 000000)"
        inputMode="numeric"
        maxLength={8}
      />

      <button
        onClick={submit}
        disabled={busy || !ready}
        className="mt-1 w-full rounded-xl bg-indigo-500 py-3 text-[15px] font-semibold text-white transition hover:bg-indigo-600 disabled:bg-slate-100 disabled:text-slate-400"
      >
        {busy ? "확인 중…" : "들어가기"}
      </button>

      {msg && <p className="mt-3 text-sm text-rose-600">{msg}</p>}

      <p className="mt-4 text-xs leading-relaxed text-slate-400">
        학번은 1학년 1반 1번이면 1101 입니다.
        처음 들어올 때 비밀번호는 000000 이고,
        들어간 뒤 내 화면에서 바꿀 수 있습니다.
      </p>
    </>
  );
}

function TeacherLogin() {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMsg("");
    const { error } = await supabase.auth.signInWithPassword({
      email: teacherEmail(id),
      password,
    });
    if (error) setMsg("아이디나 비밀번호가 맞지 않습니다.");
    setBusy(false);
  }

  return (
    <>
      <Field
        value={id}
        onChange={(e) => setId(e.target.value)}
        placeholder="아이디"
        autoCapitalize="none"
        autoCorrect="off"
      />
      <Field
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder="비밀번호"
      />

      <button
        onClick={submit}
        disabled={busy || !id || !password}
        className="mt-1 w-full rounded-xl bg-indigo-500 py-3 text-[15px] font-semibold text-white transition hover:bg-indigo-600 disabled:bg-slate-100 disabled:text-slate-400"
      >
        {busy ? "확인 중…" : "로그인"}
      </button>

      {msg && <p className="mt-3 text-sm text-rose-600">{msg}</p>}

      <p className="mt-4 text-xs leading-relaxed text-slate-400">
        선생님 계정은 관리자가 직접 만듭니다. 관리자도 여기서 로그인합니다.
        예전에 이메일로 만드신 계정이 있으면 이메일을 그대로 넣으셔도 됩니다.
      </p>
    </>
  );
}
