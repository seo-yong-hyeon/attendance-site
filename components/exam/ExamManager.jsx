"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, KeyRound, Lock, LogOut, Plus, RefreshCw, Trash2, Unlock } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { amIStaff } from "../../lib/db";
import * as ex from "../../lib/exams";
import CodeArea from "./CodeArea";
import Submissions from "./Submissions";

// 선생님: 수행평가를 만들고(문제·입장 코드·열기/마감) 제출을 확인합니다.

const SAVE_DELAY = 700;
const card = "rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)]";

// 칸마다 쓰는 대로 잠시 뒤 저장합니다. key 별로 바뀐 칸을 모아 한 번에 보냅니다.
function useAutosave(save) {
  const [state, setState] = useState(""); // "", "저장 중…", "저장됨", "저장 실패"
  const pending = useRef({});
  const timers = useRef({});
  const saveRef = useRef(save);
  saveRef.current = save;

  async function flush(key) {
    clearTimeout(timers.current[key]);
    const fields = pending.current[key];
    if (!fields) return;
    delete pending.current[key];
    try {
      await saveRef.current(key, fields);
      if (!Object.keys(pending.current).length) setState("저장됨");
    } catch (e) {
      setState("저장 실패");
      alert("저장하지 못했습니다: " + (e?.message || e));
    }
  }

  function queue(key, fields) {
    pending.current[key] = { ...pending.current[key], ...fields };
    setState("저장 중…");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => flush(key), SAVE_DELAY);
  }

  // 화면을 떠나기 전에 남은 것을 저장합니다.
  useEffect(() => () => Object.keys(pending.current).forEach(flush), []);

  return { queue, state };
}

export default function ExamManager() {
  const [staff, setStaff] = useState(null);
  const [exams, setExams] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const refresh = () => amIStaff().then(setStaff);
    refresh();
    const { data: sub } = supabase.auth.onAuthStateChange(() => refresh());
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!staff) return;
    ex.listExams()
      .then((rows) => {
        setExams(rows);
        const fromUrl = new URLSearchParams(location.search).get("exam");
        setSelectedId(rows.find((e) => e.id === fromUrl)?.id || rows[0]?.id || null);
      })
      .catch((e) =>
        setError(
          ex.isMissingTable(e)
            ? "수행평가 표를 아직 만들지 않았습니다. Supabase SQL Editor 에서 supabase/migrations/009_exams.sql 을 실행해 주세요."
            : "불러오지 못했습니다: " + (e?.message || e)
        )
      );
  }, [staff]);

  function select(id) {
    setSelectedId(id);
    history.replaceState(null, "", id ? `?exam=${id}` : location.pathname);
  }

  async function addExam() {
    try {
      const exam = await ex.createExam();
      setExams((prev) => [exam, ...prev]);
      select(exam.id);
    } catch (e) {
      alert("만들지 못했습니다: " + (e?.message || e));
    }
  }

  function patchExam(row) {
    setExams((prev) => prev.map((e) => (e.id === row.id ? { ...e, ...row } : e)));
  }

  async function removeExam(exam) {
    if (!confirm(`'${exam.title}' 수행평가를 지울까요?\n문제와 학생 제출이 모두 함께 지워지고 되돌릴 수 없습니다.`)) return;
    try {
      await ex.deleteExam(exam.id);
      const rest = exams.filter((e) => e.id !== exam.id);
      setExams(rest);
      select(rest[0]?.id || null);
    } catch (e) {
      alert("지우지 못했습니다: " + (e?.message || e));
    }
  }

  if (staff === false)
    return (
      <div className={`${card} p-8 text-center text-sm text-slate-600`}>
        선생님 계정으로 <Link href="/" className="font-semibold text-violet-600 underline">로그인</Link> 해야 수행평가를 만들 수 있습니다.
      </div>
    );
  if (error) return <div className={`${card} p-8 text-center text-sm text-red-600`}>{error}</div>;
  if (staff === null || exams === null)
    return (
      <div className={`${card} animate-pulse p-6`} aria-busy="true">
        <div className="mb-4 h-9 w-1/3 rounded-lg bg-slate-100" />
        <div className="h-[50vh] rounded-2xl bg-slate-50" />
      </div>
    );

  const exam = exams.find((e) => e.id === selectedId) || exams[0];

  return (
    <div className={`${card} overflow-hidden sm:flex`}>
      <aside className="border-b border-slate-100 p-3 sm:w-56 sm:shrink-0 sm:border-b-0 sm:border-r">
        <div className="flex gap-1 overflow-x-auto sm:flex-col">
          {exams.map((e) => (
            <button
              key={e.id}
              onClick={() => select(e.id)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                e.id === exam?.id ? "bg-violet-100 text-violet-900" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${e.is_open ? "bg-emerald-500" : "bg-slate-300"}`} title={e.is_open ? "열림" : "닫힘"} />
              <span className="truncate">{e.title || "제목 없음"}</span>
            </button>
          ))}
          <button
            onClick={addExam}
            className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <Plus size={15} /> 새 수행평가
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 p-4 sm:p-6">
        {exam ? (
          <ExamEditor key={exam.id} exam={exam} onPatch={patchExam} onDelete={() => removeExam(exam)} />
        ) : (
          <p className="py-16 text-center text-sm text-slate-400">왼쪽에서 새 수행평가를 만들어 주세요.</p>
        )}
      </div>
    </div>
  );
}

function ExamEditor({ exam, onPatch, onDelete }) {
  const [tab, setTab] = useState("questions");
  const [questions, setQuestions] = useState(null);
  const examSave = useAutosave((id, fields) => ex.updateExam(id, fields));

  useEffect(() => {
    ex.listQuestions(exam.id)
      .then(setQuestions)
      .catch((e) => alert("문제를 불러오지 못했습니다: " + (e?.message || e)));
  }, [exam.id]);

  function editExam(fields) {
    onPatch({ id: exam.id, ...fields });
    examSave.queue(exam.id, fields);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={exam.title}
          onChange={(e) => editExam({ title: e.target.value })}
          maxLength={100}
          placeholder="수행평가 이름"
          className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-xl font-bold text-slate-900 hover:border-slate-200 focus:border-violet-400 focus:outline-none"
        />
        {examSave.state && <span className="text-xs text-slate-400">{examSave.state}</span>}
        <button onClick={onDelete} className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="수행평가 삭제">
          <Trash2 size={16} />
        </button>
      </div>

      <AccessPanel exam={exam} onPatch={onPatch} />

      <div className="mb-4 mt-6 flex gap-1 border-b border-slate-100">
        {[
          ["questions", `문제${questions ? ` ${questions.length}` : ""}`],
          ["submissions", "제출 확인"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition ${
              tab === key ? "border-violet-500 text-violet-700" : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "questions" ? (
        <>
          <label className="mb-1 block text-sm font-semibold text-slate-700">안내문</label>
          <textarea
            value={exam.description}
            onChange={(e) => editExam({ description: e.target.value })}
            maxLength={5000}
            rows={3}
            placeholder="학생에게 먼저 보여 줄 안내 (예: 시간 40분, 인터넷 검색 금지, 문제마다 10점)"
            className="mb-5 w-full resize-y rounded-2xl border border-slate-200 p-3 text-[15px] text-slate-800 focus:border-violet-400 focus:outline-none"
          />
          <QuestionList examId={exam.id} questions={questions} setQuestions={setQuestions} />
        </>
      ) : (
        <Submissions exam={exam} questions={questions || []} />
      )}
    </>
  );
}

// 입장 코드와 열기/마감
function AccessPanel({ exam, onPatch }) {
  const [busy, setBusy] = useState(false);
  const [sessions, setSessions] = useState(null);

  useEffect(() => {
    let alive = true;
    const load = () => ex.listSessions(exam.id).then((s) => alive && setSessions(s)).catch(() => {});
    load();
    const channel = supabase
      .channel(`exam_sessions:${exam.id}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "exam_sessions", filter: `exam_id=eq.${exam.id}` }, load)
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [exam.id]);

  async function save(fields) {
    setBusy(true);
    try {
      onPatch(await ex.updateExam(exam.id, fields));
      return true;
    } catch (e) {
      alert(
        e?.code === "23505"
          ? "다른 수행평가가 이미 쓰고 있는 코드입니다. 다른 코드를 골라 주세요."
          : e?.code === "23514"
          ? "입장 코드는 영문·숫자 4~12자로 정해 주세요."
          : "저장하지 못했습니다: " + (e?.message || e)
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function newCode() {
    if (exam.access_code && exam.is_open && !confirm("입장 코드를 바꿀까요?\n이미 들어온 학생은 계속 풀 수 있고, 새로 들어오는 학생은 새 코드를 넣어야 합니다.")) return;
    // 드물게 다른 평가와 겹치면 한 번 더 만듭니다.
    for (let i = 0; i < 3; i++) {
      try {
        onPatch(await ex.updateExam(exam.id, { access_code: ex.randomCode() }));
        return;
      } catch (e) {
        if (e?.code !== "23505") return alert("저장하지 못했습니다: " + (e?.message || e));
      }
    }
  }

  async function customCode() {
    const input = prompt("입장 코드를 정해 주세요 (영문·숫자 4~12자)", exam.access_code || "");
    if (input === null) return;
    const code = ex.normalizeCode(input);
    if (code.length < 4 || code.length > 12) return alert("입장 코드는 영문·숫자 4~12자로 정해 주세요.");
    await save({ access_code: code });
  }

  async function toggleOpen() {
    if (exam.is_open) {
      if (!confirm("마감할까요?\n학생들이 더 들어오거나 제출하지 못합니다. 언제든 다시 열 수 있습니다.")) return;
      await save({ is_open: false });
    } else {
      await save(exam.access_code ? { is_open: true } : { is_open: true, access_code: ex.randomCode() });
    }
  }

  async function kick() {
    if (!confirm("들어와 있는 학생을 모두 내보낼까요?\n학생 화면이 처음으로 돌아가고, 다시 풀려면 지금 입장 코드를 넣어야 합니다. 이미 낸 답안은 그대로 남습니다.")) return;
    try {
      await ex.kickAll(exam.id);
      setSessions([]);
    } catch (e) {
      alert("내보내지 못했습니다: " + (e?.message || e));
    }
  }

  const entered = sessions ? new Set(sessions.map((s) => s.student_no)).size : null;

  return (
    <div className={`rounded-2xl p-4 ring-1 ${exam.is_open ? "bg-emerald-50 ring-emerald-200" : "bg-slate-50 ring-slate-200"}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">입장 코드</p>
          <p className="font-mono text-3xl font-bold tracking-[0.2em] text-slate-900">{exam.access_code || "------"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={newCode} disabled={busy} className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300 disabled:opacity-50">
            <RefreshCw size={14} /> 새 코드
          </button>
          <button onClick={customCode} disabled={busy} className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300 disabled:opacity-50">
            <KeyRound size={14} /> 직접 정하기
          </button>
          <button
            onClick={toggleOpen}
            disabled={busy}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
              exam.is_open ? "bg-slate-800 text-white hover:bg-slate-700" : "bg-emerald-500 text-white hover:bg-emerald-600"
            }`}
          >
            {exam.is_open ? <Lock size={14} /> : <Unlock size={14} />}
            {exam.is_open ? "마감하기" : "열기"}
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600">
        {exam.is_open ? (
          <>
            <b className="text-emerald-700">열려 있습니다.</b> 학생은 <b>수행평가</b> 탭에서 이 코드와 학번·이름을 넣고 들어옵니다.
          </>
        ) : (
          <>
            <b>닫혀 있습니다.</b> 문제를 다 만든 뒤 열기를 누르면 학생이 들어올 수 있습니다.
          </>
        )}
        {" "}코드를 바꾸면 새로 들어오는 학생만 막힙니다.
      </p>
      {entered !== null && (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span>지금까지 들어온 학생 {entered}명</span>
          {sessions.length > 0 && (
            <button onClick={kick} className="flex items-center gap-1 text-slate-500 underline-offset-2 hover:text-red-600 hover:underline">
              <LogOut size={13} /> 모두 내보내기
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function QuestionList({ examId, questions, setQuestions }) {
  const qSave = useAutosave((id, fields) => ex.updateQuestion(id, fields));

  if (!questions)
    return <div className="h-40 animate-pulse rounded-2xl bg-slate-50" />;

  function edit(id, fields) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...fields } : q)));
    qSave.queue(id, fields);
  }

  async function add() {
    try {
      const last = questions[questions.length - 1];
      const q = await ex.createQuestion(examId, (last?.position ?? -1) + 1, last?.language);
      setQuestions((prev) => [...prev, q]);
    } catch (e) {
      alert("문제를 만들지 못했습니다: " + (e?.message || e));
    }
  }

  async function remove(q, i) {
    if (!confirm(`${i + 1}번 문제를 지울까요? 학생이 이 문제에 낸 답은 제출 확인에서 더 보이지 않습니다.`)) return;
    try {
      await ex.deleteQuestion(q.id);
      setQuestions((prev) => prev.filter((x) => x.id !== q.id));
    } catch (e) {
      alert("지우지 못했습니다: " + (e?.message || e));
    }
  }

  // 순서를 바꾸고 번호(position)를 0,1,2… 로 다시 매깁니다.
  async function move(i, dir) {
    const next = [...questions];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    const renumbered = next.map((q, n) => ({ ...q, position: n }));
    setQuestions(renumbered);
    try {
      await Promise.all(renumbered.filter((q, n) => questions[n]?.id !== q.id).map((q) => ex.updateQuestion(q.id, { position: q.position })));
    } catch (e) {
      alert("순서를 저장하지 못했습니다: " + (e?.message || e));
    }
  }

  return (
    <div className="space-y-4">
      {questions.map((q, i) => (
        <div key={q.id} className="rounded-2xl border border-slate-200 p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-base font-bold text-violet-700">{i + 1}번</span>
            <select
              value={q.language}
              onChange={(e) => edit(q.id, { language: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700"
            >
              {Object.entries(ex.LANGUAGES).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <span className="ml-auto flex items-center gap-0.5">
              {qSave.state && i === 0 && <span className="mr-2 text-xs text-slate-400">{qSave.state}</span>}
              <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30" title="위로">
                <ArrowUp size={15} />
              </button>
              <button onClick={() => move(i, 1)} disabled={i === questions.length - 1} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30" title="아래로">
                <ArrowDown size={15} />
              </button>
              <button onClick={() => remove(q, i)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="문제 삭제">
                <Trash2 size={15} />
              </button>
            </span>
          </div>
          <textarea
            value={q.prompt}
            onChange={(e) => edit(q.id, { prompt: e.target.value })}
            maxLength={20000}
            rows={4}
            placeholder="문제 (예: 정수 n 을 입력받아 1부터 n 까지의 합을 출력하는 프로그램을 작성하시오.)"
            className="mb-2 w-full resize-y rounded-xl border border-slate-200 p-3 text-[15px] leading-relaxed text-slate-800 focus:border-violet-400 focus:outline-none"
          />
          <p className="mb-1 text-xs font-semibold text-slate-500">처음 코드 (비워 두면 빈 칸에서 시작)</p>
          <CodeArea value={q.starter_code} onChange={(v) => edit(q.id, { starter_code: v })} language={q.language} rows={4} maxLength={50000} />
        </div>
      ))}

      <button
        onClick={add}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 py-4 text-sm font-medium text-slate-500 hover:border-violet-300 hover:text-violet-700"
      >
        <Plus size={16} /> 문제 추가
      </button>
    </div>
  );
}
