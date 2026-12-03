"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import Keyboard, { FingerLegend, fingerHint } from "./Keyboard";
import { SYMBOL_STAGES, SYMBOLS } from "./content";

const PER_STAGE = 30; // 한 단계에 치는 글자 수
const PASS = 90; // 통과 정확도(%)
const stageKey = (lang, i) => `typing.symbols.${lang}.${i}`;

export function loadStageRecords(lang) {
  return SYMBOL_STAGES.map((_, i) => {
    try {
      return JSON.parse(localStorage.getItem(stageKey(lang, i)) || "null");
    } catch {
      return null;
    }
  });
}

// 단계 문제: 같은 글자가 연달아 세 번 나오지 않게 섞는다. 마지막 단계는 코드 조각을 이어 붙인다.
function makeSequence(lang, stage) {
  const s = SYMBOL_STAGES[stage];
  if (!s.keys) {
    let out = "";
    while (out.length < PER_STAGE) {
      const piece = SYMBOLS[lang][Math.floor(Math.random() * SYMBOLS[lang].length)];
      out += piece;
    }
    return out.slice(0, PER_STAGE + 6).split("");
  }
  const keys = s.keys.split("");
  const seq = [];
  while (seq.length < PER_STAGE) {
    const c = keys[Math.floor(Math.random() * keys.length)];
    if (seq.length >= 2 && seq[seq.length - 1] === c && seq[seq.length - 2] === c) continue;
    seq.push(c);
  }
  return seq;
}

/**
 * 기호 자리 연습: 한 글자씩 크게 보여 주고, 화면 키보드에 다음 키와 손가락을 표시한다.
 * onFinish(result, { stage, passed, next }) 로 결과를 넘긴다.
 */
export default function SymbolDrill({ lang, startStage, onFinish, onBack }) {
  const [stage, setStage] = useState(startStage);
  const [records, setRecords] = useState(() => loadStageRecords(lang));
  const [seq, setSeq] = useState(() => makeSequence(lang, startStage));
  const [pos, setPos] = useState(0);
  const [stats, setStats] = useState({ correct: 0, mistakes: 0, byChar: {}, combo: 0, maxCombo: 0, startedAt: null });
  const [wrong, setWrong] = useState(null); // 방금 잘못 누른 글자
  const [imeWarn, setImeWarn] = useState(false);
  const [focused, setFocused] = useState(false);
  const boxRef = useRef(null);
  const wrongTimer = useRef(null);

  useEffect(() => {
    boxRef.current?.focus();
  }, [stage]);

  function go(i) {
    setStage(i);
    setSeq(makeSequence(lang, i));
    setPos(0);
    setStats({ correct: 0, mistakes: 0, byChar: {}, combo: 0, maxCombo: 0, startedAt: null });
    setWrong(null);
    setImeWarn(false);
  }

  // 다 치면 결과로
  useEffect(() => {
    if (pos < seq.length || !stats.startedAt) return;
    const elapsedMs = Date.now() - stats.startedAt;
    const total = stats.correct + stats.mistakes;
    const accuracy = total ? Math.round((stats.correct / total) * 1000) / 10 : 100;
    const cpm = Math.round(stats.correct / (Math.max(elapsedMs, 1000) / 60000));
    const passed = accuracy >= PASS;
    const prev = records[stage];
    const isBest = passed && (!prev || accuracy > prev.accuracy || (accuracy === prev.accuracy && elapsedMs < prev.elapsedMs));
    if (isBest) {
      try {
        localStorage.setItem(stageKey(lang, stage), JSON.stringify({ accuracy, elapsedMs, cpm, at: new Date().toISOString() }));
      } catch {}
      const next = [...records];
      next[stage] = { accuracy, elapsedMs, cpm };
      setRecords(next);
    }
    onFinish(
      { cpm, accuracy, elapsedMs, correct: stats.correct, mistakes: stats.mistakes, maxCombo: stats.maxCombo, byChar: stats.byChar, isBest },
      { stage, passed, hasNext: stage + 1 < SYMBOL_STAGES.length }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos]);

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      onBack();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.isComposing || e.key === "Process" || e.keyCode === 229 || /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(e.key)) {
      e.preventDefault();
      setImeWarn(true);
      return;
    }
    if (e.key.length !== 1 || pos >= seq.length) return;
    e.preventDefault();
    setImeWarn(false);

    const expected = seq[pos];
    const startedAt = stats.startedAt ?? Date.now();
    if (e.key === expected) {
      const combo = stats.combo + 1;
      setStats({ ...stats, startedAt, correct: stats.correct + 1, combo, maxCombo: Math.max(stats.maxCombo, combo) });
      setWrong(null);
      setPos(pos + 1);
    } else {
      setStats({ ...stats, startedAt, mistakes: stats.mistakes + 1, combo: 0, byChar: { ...stats.byChar, [expected]: (stats.byChar[expected] || 0) + 1 } });
      setWrong(e.key);
      clearTimeout(wrongTimer.current);
      wrongTimer.current = setTimeout(() => setWrong(null), 400);
    }
  }

  const target = seq[pos];
  const hint = target != null ? fingerHint(target) : null;
  const total = stats.correct + stats.mistakes;
  const accuracy = total ? Math.round((stats.correct / total) * 100) : 100;
  const past = seq.slice(Math.max(0, pos - 4), pos);
  const upcoming = seq.slice(pos + 1, pos + 8);

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft size={15} /> 메뉴
        </button>
        <h2 className="font-bold text-slate-800">🔣 기호 연습</h2>
        <button onClick={() => go(stage)} className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="이 단계 처음부터">
          <RotateCcw size={16} />
        </button>
      </div>

      {/* 단계 */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SYMBOL_STAGES.map((s, i) => (
          <button
            key={s.title}
            onClick={() => go(i)}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-medium transition ${
              i === stage ? "bg-indigo-600 text-white" : records[i] ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            {records[i] && i !== stage && <Check size={13} />}
            {i + 1}. {s.title}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-400">💡 {SYMBOL_STAGES[stage].tip} · 정확도 {PASS}% 이상이면 통과</p>

      {imeWarn && (
        <p className="mt-3 rounded-xl bg-amber-100 px-4 py-2.5 text-sm font-semibold text-amber-900">
          ⌨️ 한글이 입력되고 있어요. <b>한/영 키</b>를 눌러 영어로 바꿔 주세요.
        </p>
      )}

      {/* 글자 띠: 지난 글자 · 지금 칠 글자(크게) · 다음 글자 */}
      <div
        ref={boxRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="relative mt-4 rounded-2xl bg-slate-50 px-4 py-6 outline-none ring-indigo-300 focus:ring-2"
      >
        <div className="flex items-center justify-center gap-2 font-mono">
          {past.map((c, i) => (
            <span key={`p${pos}-${i}`} className="flex h-12 w-10 items-center justify-center rounded-lg text-2xl text-slate-300">
              {c}
            </span>
          ))}
          <span
            className={`mx-1 flex h-24 w-20 items-center justify-center rounded-2xl text-5xl font-bold shadow-sm transition ${
              wrong ? "animate-[shake_0.15s] bg-rose-100 text-rose-600 ring-2 ring-rose-300" : "bg-white text-indigo-600 ring-2 ring-indigo-300"
            }`}
          >
            {target ?? ""}
          </span>
          {upcoming.map((c, i) => (
            <span key={`n${pos}-${i}`} className={`flex h-12 w-10 items-center justify-center rounded-lg bg-white text-2xl text-slate-500 ${i > 3 ? "opacity-40" : ""}`}>
              {c}
            </span>
          ))}
        </div>

        <div className="mt-4 flex justify-center">
          {hint && (
            <span className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-slate-700 shadow-sm">
              <span className={`h-3 w-3 rounded-full ${hint.finger.dot}`} />
              {hint.text}
            </span>
          )}
        </div>

        {!focused && (
          <button
            onClick={() => boxRef.current?.focus()}
            className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/75 text-base font-semibold text-indigo-600"
          >
            여기를 눌러 계속하기
          </button>
        )}
      </div>

      {/* 진행 */}
      <div className="mt-3 flex items-center gap-3 text-sm tabular-nums text-slate-500">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-indigo-500 transition-all" style={{ width: `${(pos / seq.length) * 100}%` }} />
        </div>
        <span>
          {pos} / {seq.length}
        </span>
        <span>정확도 {accuracy}%</span>
      </div>

      <Keyboard target={target} wrong={wrong} className="mt-4" />
      <div className="mt-2">
        <FingerLegend />
      </div>
    </div>
  );
}
