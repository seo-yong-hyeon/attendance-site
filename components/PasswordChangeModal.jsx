"use client";

import { useState } from "react";
import { KeyRound, X } from "lucide-react";
import * as db from "../lib/db";

// 비밀번호 변경 버튼 + 모달.
// 선생님·관리자: 아무 문자나 8자 이상 (선생님 계정 생성 규칙과 같음)
// 학생(numeric): 숫자 6자리 이상 (첫 비밀번호 000000 과 같은 형식)
export default function PasswordChangeButton({ className, numeric = false }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={
          className ||
          "flex items-center gap-1 text-sm text-slate-300 hover:text-white"
        }
      >
        <KeyRound size={14} /> 비밀번호 변경
      </button>
      {open && <Modal numeric={numeric} onClose={() => setOpen(false)} />}
    </>
  );
}

function Modal({ numeric, onClose }) {
  const min = numeric ? 6 : 8;
  const clean = (v) => (numeric ? v.replace(/D/g, "") : v);
  const fieldProps = numeric ? { inputMode: "numeric", maxLength: 8 } : {};
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    if (pw !== pw2) return setMsg("두 번 입력한 비밀번호가 다릅니다.");
    if (pw.length < min) return setMsg(numeric ? "비밀번호는 숫자 6자리 이상이어야 합니다." : "비밀번호는 8자 이상이어야 합니다.");
    setBusy(true);
    setMsg("");
    try {
      await db.changePin(pw);
      setDone(true);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-5">
      <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-lg">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">비밀번호 변경</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <>
            <p className="text-sm text-slate-600">
              바꿨습니다. 다음부터 새 비밀번호로 들어오세요.
            </p>
            <button
              onClick={onClose}
              className="mt-4 w-full rounded bg-slate-800 py-2 text-sm font-medium text-white"
            >
              닫기
            </button>
          </>
        ) : (
          <>
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(clean(e.target.value))}
              placeholder={numeric ? "새 비밀번호 (숫자 6자리 이상)" : "새 비밀번호 (8자 이상)"}
              {...fieldProps}
              className="mb-2 w-full rounded border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={pw2}
              onChange={(e) => setPw2(clean(e.target.value))}
              {...fieldProps}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="한 번 더"
              className="mb-2 w-full rounded border border-slate-200 px-3 py-2 text-sm"
            />
            <button
              onClick={submit}
              disabled={busy || pw.length < min || pw2.length < min}
              className="w-full rounded bg-slate-800 py-2 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
            >
              {busy ? "바꾸는 중…" : "바꾸기"}
            </button>
            {msg && <p className="mt-2 text-sm text-rose-600">{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}
