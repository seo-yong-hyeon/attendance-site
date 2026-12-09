"use client";

import { useEffect, useState } from "react";
import { LogOut, UserPlus, ShieldCheck, KeyRound, Users, GraduationCap, Pencil, Trash2, Lock, LockOpen } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import * as db from "../lib/db";
import { readCache, writeCache } from "../lib/cache";
import PasswordChangeButton from "./PasswordChangeModal";

// 마스터(관리자) 화면: 선생님·학생 계정을 만들고, 비밀번호를 잊은 계정을 되돌려 줍니다.
export default function MasterApp() {
  // { teachers, classes, students }. 학생 명단이라 브라우저에 남기지 않고, 이 탭을 닫기 전까지만 기억합니다.
  const [data, setData] = useState(() => readCache("user:accounts"));
  const [error, setError] = useState("");

  async function load() {
    try {
      const next = await db.listAccounts();
      writeCache("user:accounts", next);
      setData(next);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <ShieldCheck size={18} className="text-indigo-500" />
            관리자
          </h2>
          <div className="flex items-center gap-4">
            <PasswordChangeButton className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900" />
            <button
              onClick={() => supabase.auth.signOut()}
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"
            >
              <LogOut size={14} /> 로그아웃
            </button>
          </div>
        </div>
      </Card>

      <CodingLock />

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {!data ? (
        !error && <p className="py-10 text-center text-sm text-slate-500">불러오는 중…</p>
      ) : (
        <>
          <Teachers data={data} reload={load} />
          <Students data={data} reload={load} />
        </>
      )}
    </div>
  );
}

// ---------- 실습 코딩 잠금 ----------
// 수행평가 시간에 켜면 학생은 실습 코딩(/coding)을 쓸 수 없습니다. 선생님·관리자는 계속 쓸 수 있습니다.

function CodingLock() {
  const [locked, setLocked] = useState(() => readCache("user:codingLock") ?? null); // null: 불러오는 중
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    db.getCodingLock()
      .then((r) => setLocked(r.locked))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (locked !== null) writeCache("user:codingLock", locked);
  }, [locked]);

  async function toggle() {
    const next = !locked;
    if (next && !confirm("실습 코딩을 잠글까요?\n학생은 실습 코딩 페이지를 열 수 없고, 열어 둔 화면에서도 실행이 막힙니다.")) return;
    setBusy(true);
    setError("");
    try {
      setLocked((await db.setCodingLock(next)).locked);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            {locked ? <Lock size={18} className="text-rose-500" /> : <LockOpen size={18} className="text-indigo-500" />}
            실습 코딩 잠금
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {locked === null
              ? "불러오는 중…"
              : locked
              ? "잠겨 있음 · 학생은 실습 코딩을 쓸 수 없습니다 (선생님·관리자는 사용 가능)"
              : "풀려 있음 · 누구나 실습 코딩을 쓸 수 있습니다"}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={!!locked}
          aria-label="실습 코딩 잠금"
          disabled={locked === null || busy}
          onClick={toggle}
          className={`relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${locked ? "bg-rose-500" : "bg-slate-300"}`}
        >
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${locked ? "left-7" : "left-1"}`} />
        </button>
      </div>
      {error && <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
    </Card>
  );
}

// ---------- 선생님 ----------

function Teachers({ data, reload }) {
  const [open, setOpen] = useState(false);
  const classOf = (t) => data.classes.find((c) => c.teacher_id === t.id);

  async function rename(t) {
    const cls = classOf(t);
    if (!cls) return;
    const name = prompt(`${t.name || t.login_id} 선생님 반의 새 이름`, cls.name);
    if (name === null || name.trim() === cls.name) return;
    try {
      await db.renameClass(cls.id, name);
      reload();
    } catch (e) {
      alert(e.message);
    }
  }

  async function remove(t) {
    const who = `${t.name || ""}(${t.login_id})`;
    if (!confirm(`${who} 선생님 계정을 지울까요?
선생님의 반도 함께 지워지고, 되돌릴 수 없습니다.`)) return;
    try {
      let r = await db.deleteTeacherAccount(t.id);
      if (r.needConfirm) {
        if (!confirm(`이 선생님 반에 학생이 ${r.studentCount}명 있습니다.
학생 계정까지 모두 지울까요? (되돌릴 수 없음)

학생을 남기려면 [취소]를 누르고, 먼저 학생을 다른 반으로 옮겨 주세요.`)) return;
        r = await db.deleteTeacherAccount(t.id, true);
      }
      alert(r.studentsRemoved ? `지웠습니다. (학생 ${r.studentsRemoved}명 포함)` : "지웠습니다.");
      reload();
    } catch (e) {
      alert(e.message);
    }
  }

  async function reset(t) {
    const pw = prompt(`${t.name || t.login_id} 선생님의 새 비밀번호 (8자 이상)`);
    if (pw === null) return;
    try {
      await db.resetTeacherPassword(t.id, pw);
      alert("바꿨습니다. 선생님께 새 비밀번호를 알려 주세요.");
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <Card>
      <SectionHead icon={Users} title={`선생님 ${data.teachers.length}명`}>
        <AddButton onClick={() => setOpen(!open)}>선생님 추가</AddButton>
      </SectionHead>

      {open && (
        <NewTeacher
          onDone={() => {
            setOpen(false);
            reload();
          }}
        />
      )}

      {data.teachers.length === 0 ? (
        <Empty>아직 등록된 선생님이 없습니다.</Empty>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-slate-500">
              <th className="py-2 pr-2 font-medium">아이디</th>
              <th className="py-2 pr-2 font-medium">이름</th>
              <th className="py-2 pr-2 font-medium">반</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {data.teachers.map((t) => (
              <tr key={t.id} className="border-b border-slate-100 last:border-0">
                <td className="py-2.5 pr-2 font-medium">{t.login_id}</td>
                <td className="py-2.5 pr-2 text-slate-600">{t.name || "-"}</td>
                <td className="py-2.5 pr-2 text-slate-600">
                  {classOf(t)?.name || "-"}
                  {classOf(t) && (
                    <button onClick={() => rename(t)} className="ml-1 align-middle text-slate-400 hover:text-indigo-600" title="반 이름 바꾸기">
                      <Pencil size={12} />
                    </button>
                  )}
                </td>
                <td className="whitespace-nowrap py-2.5 text-right">
                  <ResetButton onClick={() => reset(t)} />
                  <DeleteButton onClick={() => remove(t)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Hint>선생님은 로그인 탭의 "선생님" 에서 아이디와 비밀번호로 들어옵니다.</Hint>
    </Card>
  );
}

function NewTeacher({ onDone }) {
  const [f, setF] = useState({ loginId: "", password: "", name: "", className: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit() {
    setBusy(true);
    setMsg("");
    try {
      await db.createTeacher(f);
      onDone();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          value={f.loginId}
          onChange={(e) => setF({ ...f, loginId: e.target.value.toLowerCase().replace(/\s/g, "") })}
          placeholder="아이디 (예: kim)"
          autoCapitalize="none"
        />
        <Input type="password" value={f.password} onChange={set("password")} placeholder="비밀번호 (8자 이상)" />
        <Input value={f.name} onChange={set("name")} placeholder="이름" />
        <Input value={f.className} onChange={set("className")} placeholder="반 이름 (예: 1학년 3반)" />
      </div>
      <p className="mt-2 text-xs text-slate-400">아이디: 영문 소문자로 시작, 영문 소문자·숫자·. _ - 로 3~20자</p>
      <FormButtons busy={busy} disabled={!LOGIN_ID.test(f.loginId) || f.password.length < 8} onSubmit={submit} onCancel={onDone} />
      {msg && <p className="mt-2 text-sm text-rose-600">{msg}</p>}
    </Form>
  );
}

// ---------- 학생 ----------

function Students({ data, reload }) {
  const [open, setOpen] = useState(false);
  const byClass = data.classes
    .map((c) => ({ ...c, students: data.students.filter((s) => s.class_id === c.id) }))
    .filter((c) => c.students.length > 0);

  async function remove(s) {
    if (!confirm(`${s.student_code} ${s.name || ""} 학생 계정을 지울까요?
이 학번으로 더는 로그인할 수 없고, 되돌릴 수 없습니다.`)) return;
    try {
      await db.deleteStudentAccount(s.id);
      reload();
    } catch (e) {
      alert(e.message);
    }
  }

  async function reset(s) {
    if (!confirm(`${s.student_code} ${s.name || ""} 학생의 비밀번호를 000000 으로 되돌릴까요?`)) return;
    try {
      await db.resetStudentPassword(s.student_code);
      alert("000000 으로 되돌렸습니다.");
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <Card>
      <SectionHead icon={GraduationCap} title={`학생 ${data.students.length}명`}>
        <AddButton onClick={() => setOpen(!open)} disabled={data.classes.length === 0}>
          학생 추가
        </AddButton>
      </SectionHead>

      {data.classes.length === 0 && <Hint>학생을 넣을 반이 없습니다. 선생님을 먼저 추가하면 반이 함께 만들어집니다.</Hint>}

      {open && (
        <NewStudents
          classes={data.classes}
          onDone={() => {
            setOpen(false);
            reload();
          }}
        />
      )}

      {byClass.length === 0 ? (
        <Empty>아직 등록된 학생이 없습니다.</Empty>
      ) : (
        byClass.map((c) => (
          <div key={c.id} className="mt-3">
            <h3 className="mb-1 text-sm font-semibold text-slate-700">
              {c.name} <span className="font-normal text-slate-400">{c.students.length}명</span>
            </h3>
            <table className="w-full text-sm">
              <tbody>
                {c.students.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 last:border-0">
                    <td className="w-20 py-2 pr-2 font-medium">{s.student_code}</td>
                    <td className="py-2 pr-2 text-slate-600">{s.name || "-"}</td>
                    <td className="py-2 pr-2 text-xs text-slate-400">{s.logged_in ? "로그인 해 봄" : "아직 로그인 안 함"}</td>
                    <td className="whitespace-nowrap py-2 text-right">
                      <ResetButton onClick={() => reset(s)} />
                      <DeleteButton onClick={() => remove(s)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))
      )}

      <Hint>학생은 로그인 탭의 "학생" 에서 학번으로 들어옵니다. 첫 비밀번호는 000000 이고, 들어간 뒤 바꿀 수 있습니다.</Hint>
    </Card>
  );
}

// 한 줄에 한 명: "1101 홍길동" (엑셀에서 학번·이름 두 칸을 복사해 붙여넣어도 됩니다)
function parseStudents(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [code, ...rest] = l.split(/[\s,\t]+/);
      return { code, name: rest.join(" ") };
    });
}

function NewStudents({ classes, onDone }) {
  const [classId, setClassId] = useState(classes[0]?.id || "");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const list = parseStudents(text);

  async function submit() {
    setBusy(true);
    setMsg("");
    try {
      const r = await db.createStudents(classId, list);
      const lines = [`새로 만듦 ${r.created}명, 이미 있던 계정 ${r.existing}명`];
      r.failed.forEach((f) => lines.push(`· ${f.code}: ${f.why}`));
      if (r.failed.length) setMsg(lines.join("\n"));
      else {
        alert(lines[0]);
        onDone();
      }
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Form>
      <select
        value={classId}
        onChange={(e) => setClassId(e.target.value)}
        className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
      >
        {classes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"한 줄에 한 명씩 학번과 이름\n1101 홍길동\n1102 김철수"}
        rows={6}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
      />
      <p className="mt-1 text-xs text-slate-400">
        {list.length}명 · 엑셀에서 학번·이름 두 칸을 복사해 붙여넣어도 됩니다 · 첫 비밀번호는 000000
      </p>
      <FormButtons busy={busy} disabled={!classId || list.length === 0} onSubmit={submit} onCancel={onDone} />
      {msg && <p className="mt-2 whitespace-pre-line text-sm text-rose-600">{msg}</p>}
    </Form>
  );
}

// 서버(app/api/create-teacher)와 같은 규칙
const LOGIN_ID = /^[a-z][a-z0-9._-]{2,19}$/;

// ---------- 작은 부품 ----------

function Card({ children }) {
  return <div className="rounded-3xl bg-white px-5 py-4 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:px-6">{children}</div>;
}

function SectionHead({ icon: Icon, title, children }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="flex items-center gap-2 font-bold text-slate-800">
        <Icon size={17} className="text-indigo-500" /> {title}
      </h2>
      {children}
    </div>
  );
}

function AddButton({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 disabled:bg-slate-100 disabled:text-slate-400"
    >
      <UserPlus size={15} /> {children}
    </button>
  );
}

function ResetButton({ onClick }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900">
      <KeyRound size={13} /> 비밀번호 초기화
    </button>
  );
}

function DeleteButton({ onClick }) {
  return (
    <button onClick={onClick} className="ml-1 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="계정 삭제">
      <Trash2 size={13} /> 삭제
    </button>
  );
}

function Form({ children }) {
  return <div className="mb-4 rounded-2xl bg-slate-50 p-4">{children}</div>;
}

function Input(props) {
  return <input {...props} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />;
}

function FormButtons({ busy, disabled, onSubmit, onCancel }) {
  return (
    <div className="mt-3 flex gap-2">
      <button
        onClick={onSubmit}
        disabled={busy || disabled}
        className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
      >
        {busy ? "만드는 중…" : "만들기"}
      </button>
      <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
        취소
      </button>
    </div>
  );
}

function Empty({ children }) {
  return <p className="py-8 text-center text-sm text-slate-400">{children}</p>;
}

function Hint({ children }) {
  return <p className="mt-3 text-xs leading-relaxed text-slate-400">{children}</p>;
}
