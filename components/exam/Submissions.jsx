"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Copy, FileSpreadsheet, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import * as ex from "../../lib/exams";

// 선생님: 학생 제출 확인 · 점수와 메모 · 엑셀로 내보내기. 새 제출은 바로 나타납니다.

const timeFmt = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmt = (iso) => (iso ? timeFmt.format(new Date(iso)) : "");

export default function Submissions({ exam, questions }) {
  const [subs, setSubs] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [open, setOpen] = useState(() => new Set());

  useEffect(() => {
    let alive = true;
    let timer;
    const load = () =>
      Promise.all([ex.listSubmissions(exam.id), ex.listSessions(exam.id)])
        .then(([s, ss]) => {
          if (!alive) return;
          setSubs(s);
          setSessions(ss);
        })
        .catch((e) => alive && alert("제출을 불러오지 못했습니다: " + (e?.message || e)));
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };
    load();
    const filter = `exam_id=eq.${exam.id}`;
    const channel = supabase
      .channel(`exam_subs:${exam.id}:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "exam_submissions", filter }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "exam_sessions", filter }, later)
      .subscribe();
    return () => {
      alive = false;
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [exam.id]);

  // 같은 학번으로 여러 기기에서 들어왔거나 이름을 다르게 넣은 경우 알려 줍니다.
  const warnings = useMemo(() => {
    const by = {};
    for (const s of sessions) (by[s.student_no] ||= []).push(s);
    const out = {};
    for (const [no, list] of Object.entries(by)) {
      const names = [...new Set(list.map((s) => s.student_name))];
      const msgs = [];
      if (names.length > 1) msgs.push(`이름을 다르게 넣음: ${names.join(", ")}`);
      if (list.length > 1) msgs.push(`${list.length}번 입장 (다른 기기나 새로고침 후 다시 입장)`);
      if (msgs.length) out[no] = msgs;
    }
    return out;
  }, [sessions]);

  const notYet = useMemo(() => {
    if (!subs) return [];
    const done = new Set(subs.map((s) => s.student_no));
    const seen = new Map();
    for (const s of sessions) if (!done.has(s.student_no)) seen.set(s.student_no, s.student_name);
    return [...seen].sort(([a], [b]) => a.localeCompare(b));
  }, [subs, sessions]);

  function toggle(id) {
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function grade(sub, fields) {
    setSubs((prev) => prev.map((s) => (s.id === sub.id ? { ...s, ...fields } : s)));
    try {
      await ex.gradeSubmission(sub.id, fields);
    } catch (e) {
      alert("저장하지 못했습니다: " + (e?.message || e));
    }
  }

  async function remove(sub) {
    if (!confirm(`${sub.student_no} ${sub.student_name} 학생의 제출을 지울까요? 되돌릴 수 없습니다.`)) return;
    try {
      await ex.deleteSubmission(sub.id);
      setSubs((prev) => prev.filter((s) => s.id !== sub.id));
    } catch (e) {
      alert("지우지 못했습니다: " + (e?.message || e));
    }
  }

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const rows = subs.map((s) => {
      const row = { 학번: s.student_no, 이름: s.student_name, "제출 시각": fmt(s.submitted_at), "제출 횟수": s.submit_count, 점수: s.score ?? "", 메모: s.teacher_note };
      questions.forEach((q, i) => (row[`${i + 1}번`] = s.answers?.[q.id] ?? ""));
      return row;
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "제출");
    const safe = (exam.title || "수행평가").replace(/[\\/:*?"<>|]/g, "_");
    XLSX.writeFile(wb, `${safe}_제출.xlsx`);
  }

  if (!subs) return <div className="h-40 animate-pulse rounded-2xl bg-slate-50" />;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <p className="text-sm text-slate-600">
          제출 <b className="text-slate-900">{subs.length}</b>명 · 들어왔지만 아직 안 냄 <b className="text-slate-900">{notYet.length}</b>명
        </p>
        {subs.length > 0 && (
          <button onClick={exportExcel} className="ml-auto flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300">
            <FileSpreadsheet size={15} /> 엑셀로 받기
          </button>
        )}
      </div>

      {notYet.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5 rounded-2xl bg-amber-50 p-3 text-sm">
          <span className="mr-1 font-semibold text-amber-800">아직 안 냄</span>
          {notYet.map(([no, name]) => (
            <span key={no} className="rounded-lg bg-white px-2 py-0.5 text-amber-900 ring-1 ring-amber-200">
              {no} {name}
            </span>
          ))}
        </div>
      )}

      {subs.length === 0 ? (
        <p className="py-12 text-center text-sm text-slate-400">아직 제출한 학생이 없습니다. 학생이 내면 여기에 바로 나타납니다.</p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {subs.map((s) => {
            const isOpen = open.has(s.id);
            const warn = warnings[s.student_no];
            return (
              <div key={s.id}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                  <button onClick={() => toggle(s.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    {isOpen ? <ChevronDown size={16} className="shrink-0 text-slate-400" /> : <ChevronRight size={16} className="shrink-0 text-slate-400" />}
                    <span className="font-mono text-sm font-semibold text-slate-900">{s.student_no}</span>
                    <span className="truncate font-medium text-slate-800">{s.student_name}</span>
                    {warn && (
                      <span title={warn.join("\n")} className="flex shrink-0 items-center text-amber-500">
                        <AlertTriangle size={15} />
                      </span>
                    )}
                  </button>
                  <span className="text-xs text-slate-400">
                    {fmt(s.submitted_at)}
                    {s.submit_count > 1 && ` · ${s.submit_count}번째 제출`}
                  </span>
                  <label className="flex items-center gap-1 text-sm text-slate-500">
                    점수
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step="any"
                      defaultValue={s.score ?? ""}
                      onBlur={(e) => {
                        const v = e.target.value === "" ? null : Number(e.target.value);
                        if (v !== (s.score ?? null)) grade(s, { score: v });
                      }}
                      className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-right text-slate-900 focus:border-violet-400 focus:outline-none"
                    />
                  </label>
                </div>

                {isOpen && (
                  <div className="space-y-4 bg-slate-50/60 px-4 pb-4 pt-2">
                    {warn && (
                      <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                        {warn.map((m) => (
                          <p key={m}>⚠ {m}</p>
                        ))}
                      </div>
                    )}
                    {questions.map((q, i) => (
                      <Answer key={q.id} n={i + 1} question={q} code={s.answers?.[q.id]} />
                    ))}
                    <div>
                      <p className="mb-1 text-xs font-semibold text-slate-500">메모 (학생에게 보이지 않음)</p>
                      <textarea
                        defaultValue={s.teacher_note}
                        maxLength={2000}
                        rows={2}
                        onBlur={(e) => e.target.value !== s.teacher_note && grade(s, { teacher_note: e.target.value })}
                        className="w-full resize-y rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-800 focus:border-violet-400 focus:outline-none"
                      />
                    </div>
                    <button onClick={() => remove(s)} className="flex items-center gap-1 text-xs text-slate-400 hover:text-red-600">
                      <Trash2 size={13} /> 이 제출 지우기
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Answer({ n, question, code }) {
  const [copied, setCopied] = useState(false);
  const empty = !code || !code.trim() || code === question.starter_code;

  async function copy() {
    try {
      await navigator.clipboard.writeText(code || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert("복사하지 못했습니다.");
    }
  }

  return (
    <div>
      <div className="mb-1 flex items-center gap-2">
        <span className="text-sm font-bold text-violet-700">{n}번</span>
        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">{ex.LANGUAGES[question.language]}</span>
        <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{question.prompt}</span>
        {!empty && (
          <button onClick={copy} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-white hover:text-slate-900">
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "복사됨" : "복사"}
          </button>
        )}
      </div>
      {empty ? (
        <p className="rounded-xl bg-white px-3 py-2 text-sm text-slate-400 ring-1 ring-slate-200">답을 쓰지 않았습니다.</p>
      ) : (
        <pre className="max-h-[50vh] overflow-auto whitespace-pre rounded-xl bg-white p-3 font-mono text-[13px] leading-6 text-slate-800 ring-1 ring-slate-200">{code}</pre>
      )}
    </div>
  );
}
