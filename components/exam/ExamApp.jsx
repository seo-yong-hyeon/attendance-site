"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, LogOut, Play, Send } from "lucide-react";
import { amIStaff } from "../../lib/db";
import { studentApi, LANGUAGES } from "../../lib/exams";
import CodeArea from "./CodeArea";
import RunnerSheet, { SHEET_HEIGHT } from "./RunnerSheet";

// 학생: 입장 코드 + 학번 + 이름으로 들어와 문제를 풀고 제출합니다. 로그인은 없습니다.
// 입장표(token)와 쓰던 답은 이 브라우저에 저장해서, 새로고침해도 이어서 풉니다.

const TOKEN_KEY = "comedu.exam.token";
const draftKey = (token) => `comedu.exam.draft.${token}`;
const REFRESH_MS = 30000; // 선생님이 문제를 고치거나 마감했는지 가끔 확인
const card = "rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)]";
const timeFmt = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

export default function ExamApp() {
  const [token, setToken] = useState(undefined); // undefined = 아직 저장된 것 확인 전
  const [staff, setStaff] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem(TOKEN_KEY));
    amIStaff().then(setStaff);
  }, []);

  function enter(t) {
    localStorage.setItem(TOKEN_KEY, t);
    setToken(t);
  }

  function leave(t, message) {
    localStorage.removeItem(TOKEN_KEY);
    if (t) localStorage.removeItem(draftKey(t));
    setToken(null);
    if (message) alert(message);
  }

  return (
    <>
      {token === undefined ? (
        <div className={`${card} mx-auto h-72 max-w-md animate-pulse`} />
      ) : token ? (
        <ExamSheet key={token} token={token} onLeave={(msg) => leave(token, msg)} />
      ) : (
        <EnterForm onEnter={enter} />
      )}
      {staff && (
        <p className="mt-6 text-center text-sm text-slate-500">
          선생님이시군요. 문제를 만들고 제출을 보려면{" "}
          <Link href="/exam/manage" className="font-semibold text-violet-700 underline">
            수행평가 관리
          </Link>
          로 가세요.
        </p>
      )}
    </>
  );
}

function EnterForm({ onEnter }) {
  const [code, setCode] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { token } = await studentApi.enter(code, studentNo.trim(), name.trim());
      onEnter(token);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border border-slate-200 px-4 py-3 text-[16px] text-slate-900 focus:border-violet-400 focus:outline-none";

  return (
    <form onSubmit={submit} className={`${card} mx-auto max-w-md space-y-4 p-6`}>
      <div>
        <label className="mb-1 block text-sm font-semibold text-slate-700">입장 코드</label>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="선생님이 알려 준 코드"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className={`${input} font-mono text-xl tracking-[0.2em] placeholder:font-sans placeholder:text-[16px] placeholder:tracking-normal`}
          required
        />
      </div>
      <div className="flex gap-3">
        <div className="w-32 shrink-0">
          <label className="mb-1 block text-sm font-semibold text-slate-700">학번</label>
          <input value={studentNo} onChange={(e) => setStudentNo(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="1101" maxLength={10} className={input} required />
        </div>
        <div className="min-w-0 flex-1">
          <label className="mb-1 block text-sm font-semibold text-slate-700">이름</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" maxLength={20} className={input} required />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-violet-600 py-3 text-[16px] font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
        {busy ? "확인하는 중…" : "들어가기"}
      </button>
      <p className="text-center text-xs text-slate-400">학번과 이름을 정확히 넣어 주세요. 다른 사람 이름으로 내면 안 됩니다.</p>
    </form>
  );
}

function ExamSheet({ token, onLeave }) {
  const [data, setData] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(null); // { answers, at, count }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const runner = useRef(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;

  useEffect(() => {
    let alive = true;
    async function load(first) {
      try {
        const d = await studentApi.load(token);
        if (!alive) return;
        setData(d);
        if (first) {
          const draft = readJson(draftKey(token)) || {};
          const sub = d.submission?.answers || {};
          const init = {};
          for (const q of d.questions) init[q.id] = draft[q.id] ?? sub[q.id] ?? q.starter_code;
          setAnswers(init);
          if (d.submission) setSubmitted({ answers: sub, at: d.submission.submitted_at, count: d.submission.submit_count });
        } else {
          // 선생님이 문제를 새로 넣었으면 그 문제의 처음 코드로 채웁니다.
          setAnswers((prev) => {
            const next = { ...prev };
            for (const q of d.questions) if (!(q.id in next)) next[q.id] = q.starter_code;
            return next;
          });
        }
        setError("");
      } catch (e) {
        if (!alive) return;
        if (e.status === 401) onLeaveRef.current(e.message);
        else setError(e.message);
      }
    }
    load(true);
    const timer = setInterval(() => load(false), REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [token]);

  function edit(id, value) {
    const next = { ...answersRef.current, [id]: value };
    setAnswers(next);
    try {
      localStorage.setItem(draftKey(token), JSON.stringify(next));
    } catch {}
  }

  async function submit() {
    const blank = data.questions.filter((q) => !(answers[q.id] || "").trim() || answers[q.id] === q.starter_code).length;
    const msg = (blank ? `아직 안 쓴 문제가 ${blank}개 있습니다.\n` : "") + (submitted ? "다시 제출할까요? 마지막에 낸 답이 남습니다." : "제출할까요? 마감 전까지는 고쳐서 다시 낼 수 있습니다.");
    if (!confirm(msg)) return;
    setBusy(true);
    const sent = { ...answers };
    try {
      const r = await studentApi.submit(token, sent);
      setSubmitted({ answers: sent, at: r.submittedAt, count: r.submitCount });
    } catch (e) {
      if (e.status === 401) onLeave(e.message);
      else {
        alert(e.message);
        if (e.status === 403) setData((d) => d && { ...d, exam: { ...d.exam, is_open: false } });
      }
    } finally {
      setBusy(false);
    }
  }

  // 실행은 학생 브라우저 안에서만 합니다 (제출과 상관없음).
  function runCode(q, i) {
    runner.current?.run(`${i + 1}번`, q.language, answersRef.current[q.id] ?? "");
  }

  function leave() {
    const msg = changed
      ? "고친 답을 아직 제출하지 않았습니다. 그래도 나갈까요? 나가면 이 컴퓨터에 남은 답도 지워집니다."
      : "나갈까요? 다시 들어오려면 입장 코드를 넣어야 합니다.";
    if (confirm(msg)) onLeave();
  }

  if (!data)
    return error ? (
      <div className={`${card} mx-auto max-w-md p-8 text-center text-sm text-red-600`}>{error}</div>
    ) : (
      <div className={`${card} h-96 animate-pulse`} aria-busy="true" />
    );

  const { exam, questions, me } = data;
  const closed = !exam.is_open;
  const changed = questions.some((q) => (answers[q.id] ?? "") !== (submitted?.answers?.[q.id] ?? q.starter_code));

  return (
    <div className="space-y-4" style={sheetOpen ? { paddingBottom: SHEET_HEIGHT } : undefined}>
      <div className={`${card} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-slate-900">{exam.title}</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {me.studentNo} {me.name}
            </p>
          </div>
          <button onClick={leave} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900">
            <LogOut size={14} /> 나가기
          </button>
        </div>
        {exam.description && <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-violet-50 p-4 text-[15px] leading-relaxed text-slate-700">{exam.description}</p>}
        {closed && <p className="mt-4 rounded-2xl bg-slate-800 px-4 py-3 text-sm font-medium text-white">마감되었습니다. 더 제출할 수 없습니다.</p>}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>

      {questions.length === 0 && <div className={`${card} p-8 text-center text-sm text-slate-400`}>아직 문제가 없습니다. 선생님이 문제를 올리면 잠시 뒤 나타납니다.</div>}

      {questions.map((q, i) => (
        <div key={q.id} className={`${card} p-5 sm:p-6`}>
          <div className="mb-3 flex items-center gap-2">
            <span className="text-lg font-bold text-violet-700">{i + 1}번</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">{LANGUAGES[q.language]}</span>
            <button
              onClick={() => runCode(q, i)}
              className="ml-auto flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-300"
              title="Ctrl+Enter"
            >
              <Play size={14} /> 실행해 보기
            </button>
          </div>
          <p className="mb-4 whitespace-pre-wrap text-[16px] leading-relaxed text-slate-800">{q.prompt}</p>
          <CodeArea
            value={answers[q.id] ?? ""}
            onChange={(v) => edit(q.id, v)}
            onRun={() => runCode(q, i)}
            language={q.language}
            readOnly={closed}
            rows={12}
            maxLength={50000}
            placeholder="여기에 코드를 쓰세요 (Ctrl+Enter 로 실행해 볼 수 있습니다)"
          />
        </div>
      ))}

      {questions.length > 0 && (
        // 결과 창이 열려 있으면 화면을 가리지 않도록 제출 칸을 따라다니지 않게 둡니다.
        <div className={`${card} ${sheetOpen ? "" : "sticky bottom-4"} flex flex-wrap items-center gap-3 p-4`}>
          <div className="min-w-0 flex-1 text-sm">
            {submitted ? (
              <p className="flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 size={16} /> {timeFmt.format(new Date(submitted.at))}에 제출했습니다{submitted.count > 1 && ` (${submitted.count}번째)`}.
                {changed && !closed && <span className="text-amber-600"> 고친 내용은 다시 제출해야 반영됩니다.</span>}
              </p>
            ) : (
              <p className="text-slate-500">다 풀었으면 제출을 누르세요. 마감 전까지는 다시 낼 수 있습니다.</p>
            )}
          </div>
          <button
            onClick={submit}
            disabled={busy || closed}
            className="flex items-center gap-1.5 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-700 disabled:opacity-40"
          >
            <Send size={16} /> {busy ? "제출하는 중…" : submitted ? "다시 제출" : "제출"}
          </button>
        </div>
      )}

      <RunnerSheet ref={runner} onOpenChange={setSheetOpen} />
    </div>
  );
}
