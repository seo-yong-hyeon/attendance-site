"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Keyboard as KeyboardIcon, RotateCcw, Trophy } from "lucide-react";
import { LANGS, MODES, SYMBOL_STAGES } from "./content";
import SymbolDrill, { loadStageRecords } from "./SymbolDrill";
import Keyboard from "./Keyboard";
import {
  TIMED_SECONDS,
  charLabel,
  loadBest,
  makeRound,
  mistakesByKey,
  saveIfBest,
  scoreOf,
  skipIndent,
} from "./typingModel";
import { colorize } from "./highlight";

const PREF_KEY = "typing.prefs";

function newGame(lang, mode, lastTitle) {
  const round = makeRound(lang, mode, lastTitle);
  return {
    ...round,
    pos: skipIndent(round.text, 0),
    correct: 0,
    mistakes: 0,
    byChar: {},
    wrongAt: new Set(),
    combo: 0,
    maxCombo: 0,
    startedAt: null,
    flash: false,
  };
}

export default function TypingGame() {
  const [lang, setLang] = useState("python");
  const [mode, setMode] = useState("lines");
  const [phase, setPhase] = useState("menu"); // menu | play | drill | result
  const [drill, setDrill] = useState({ stage: 0, info: null }); // 기호 연습 단계와 마지막 결과 정보
  const [game, setGame] = useState(null);
  const [result, setResult] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [imeWarn, setImeWarn] = useState(false);
  const [focused, setFocused] = useState(false);
  const [bests, setBests] = useState({});
  const boxRef = useRef(null);

  // 마지막으로 고른 언어·모드를 기억 (브라우저 저장소는 화면이 뜬 뒤에 읽는다)
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
      if (LANGS[p.lang]) setLang(p.lang);
      if (MODES[p.mode]) setMode(p.mode);
    } catch {}
  }, []);

  useEffect(() => {
    const b = {};
    Object.keys(MODES).forEach((m) => (b[m] = loadBest(lang, m)));
    b.symbolStages = loadStageRecords(lang);
    setBests(b);
  }, [lang, phase]);

  function savePrefs(l, m) {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ lang: l, mode: m }));
    } catch {}
  }

  // 기호 연습은 단계별 자리 연습 화면으로 간다. stage 를 안 주면 아직 통과 못 한 첫 단계부터.
  function startDrill(stage) {
    setMode("symbols");
    savePrefs(lang, "symbols");
    if (stage == null) {
      const recs = loadStageRecords(lang);
      stage = Math.max(0, recs.findIndex((r) => !r));
    }
    setDrill({ stage, info: null });
    setResult(null);
    setPhase("drill");
  }

  function setDrillRound(stage) {
    setDrill((d) => ({ stage, info: null, round: (d.round || 0) + 1 }));
    setResult(null);
    setPhase("drill");
  }

  function start(m = mode) {
    if (m === "symbols") return startDrill();
    setMode(m);
    savePrefs(lang, m);
    setGame(newGame(lang, m, game?.title));
    setResult(null);
    setImeWarn(false);
    setPhase("play");
    setTimeout(() => boxRef.current?.focus(), 0);
  }

  // 시간 표시용 시계. 60초 도전은 시간이 다 되면 끝낸다.
  useEffect(() => {
    if (phase !== "play" || !game?.startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [phase, game?.startedAt]);

  useEffect(() => {
    if (phase === "play" && mode === "timed" && game?.startedAt && now - game.startedAt >= TIMED_SECONDS * 1000) {
      finish(game, game.startedAt + TIMED_SECONDS * 1000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  function finish(g, endAt = Date.now()) {
    const elapsedMs = g.startedAt ? endAt - g.startedAt : 0;
    const { cpm, accuracy } = scoreOf({ correct: g.correct, mistakes: g.mistakes, elapsedMs });
    const r = { cpm, accuracy, elapsedMs, correct: g.correct, mistakes: g.mistakes, maxCombo: g.maxCombo, byChar: g.byChar };
    r.isBest = saveIfBest(lang, mode, { cpm, accuracy, elapsedMs });
    setResult(r);
    setPhase("result");
  }

  function onKeyDown(e) {
    if (phase !== "play" || !game) return;
    if (e.key === "Escape") {
      e.preventDefault();
      setPhase("menu");
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // 한글 입력 상태로 치면 조합 중 키("Process")나 한글 글자가 들어온다
    if (e.isComposing || e.key === "Process" || e.keyCode === 229 || /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(e.key)) {
      e.preventDefault();
      setImeWarn(true);
      return;
    }

    let typed = null;
    if (e.key === "Enter") typed = "\n";
    else if (e.key === "Tab") typed = "\t";
    else if (e.key.length === 1) typed = e.key;
    if (typed === null) return;
    e.preventDefault();
    setImeWarn(false);

    setGame((g) => {
      const startedAt = g.startedAt ?? Date.now();
      const expected = g.text[g.pos];

      // Tab: 들여쓰기 자리에서는 공백 4칸까지 한 번에
      if (typed === "\t") {
        if (expected !== " ") return { ...g, startedAt };
        let p = g.pos;
        let n = 0;
        while (g.text[p] === " " && n < 4) {
          p++;
          n++;
        }
        return advance(g, p, n, startedAt);
      }

      if (typed === expected) {
        let p = g.pos + 1;
        if (typed === "\n") p = skipIndent(g.text, p); // 다음 줄 들여쓰기 자동
        return advance(g, p, 1, startedAt);
      }

      // 틀림: 커서는 그대로, 그 글자를 틀린 글자로 기록
      const wrongAt = new Set(g.wrongAt);
      wrongAt.add(g.pos);
      return {
        ...g,
        startedAt,
        mistakes: g.mistakes + 1,
        byChar: { ...g.byChar, [expected]: (g.byChar[expected] || 0) + 1 },
        wrongAt,
        combo: 0,
        flash: !g.flash,
      };
    });
  }

  function advance(g, p, count, startedAt) {
    const combo = g.combo + count;
    return { ...g, startedAt, pos: p, correct: g.correct + count, combo, maxCombo: Math.max(g.maxCombo, combo) };
  }

  // 마지막 글자까지 치면 끝 (상태를 바꾸는 함수 안에서 끝내면 개발 모드에서 두 번 불릴 수 있어서 여기서 처리)
  useEffect(() => {
    if (phase === "play" && game && game.pos >= game.text.length) finish(game);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.pos]);

  return (
    <div className="space-y-4">
      {phase === "menu" && (
        <Menu
          lang={lang}
          onLang={(l) => {
            setLang(l);
            savePrefs(l, mode);
          }}
          mode={mode}
          bests={bests}
          onStart={start}
        />
      )}

      {phase === "play" && game && (
        <Play
          game={game}
          lang={lang}
          mode={mode}
          now={now}
          imeWarn={imeWarn}
          focused={focused}
          boxRef={boxRef}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onBack={() => setPhase("menu")}
          onRestart={() => start(mode)}
        />
      )}

      {phase === "drill" && (
        <SymbolDrill
          key={`${lang}-${drill.stage}-${drill.round || 0}`}
          lang={lang}
          startStage={drill.stage}
          onBack={() => setPhase("menu")}
          onFinish={(r, info) => {
            setResult(r);
            setDrill({ stage: info.stage, info });
            setPhase("result");
          }}
        />
      )}

      {phase === "result" && result && (
        <Result
          result={result}
          lang={lang}
          mode={mode}
          best={bests[mode]}
          drill={mode === "symbols" ? drill.info : null}
          onAgain={() => (mode === "symbols" ? setDrillRound(drill.info.stage) : start(mode))}
          onNext={mode === "symbols" && drill.info?.passed && drill.info?.hasNext ? () => setDrillRound(drill.info.stage + 1) : null}
          onMenu={() => setPhase("menu")}
        />
      )}
    </div>
  );
}

/* ── 메뉴 ─────────────────────────────────────────── */

function Menu({ lang, onLang, mode, bests, onStart }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <KeyboardIcon size={20} className="text-indigo-500" /> 연습할 언어와 모드를 고르세요
        </h2>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {Object.entries(LANGS).map(([key, l]) => (
            <button
              key={key}
              onClick={() => onLang(key)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                lang === key ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {Object.entries(MODES).map(([key, m]) => (
          <button
            key={key}
            onClick={() => onStart(key)}
            className={`rounded-2xl p-4 text-left ring-1 transition hover:ring-2 hover:ring-indigo-400 ${
              mode === key ? "bg-indigo-50/60 ring-indigo-200" : "bg-white ring-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-slate-800">
                <span className="mr-1.5">{m.emoji}</span>
                {m.label}
              </span>
              {key === "symbols"
                ? bests.symbolStages?.some(Boolean) && (
                    <span className="text-xs font-medium text-emerald-600">
                      {bests.symbolStages.filter(Boolean).length} / {SYMBOL_STAGES.length} 단계 통과
                    </span>
                  )
                : bests[key] && (
                    <span className="flex items-center gap-1 text-xs font-medium text-amber-600">
                      <Trophy size={13} /> {bests[key].cpm}타
                    </span>
                  )}
            </div>
            <p className="mt-1 text-sm leading-6 text-slate-500">{m.desc}</p>
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs leading-5 text-slate-400">
        한/영 키를 <b>영어</b>로 두고 시작하세요. 틀린 글자는 맞게 칠 때까지 넘어가지 않습니다. 기록은 이 브라우저에만 저장됩니다.
      </p>
    </div>
  );
}

/* ── 연습 화면 ─────────────────────────────────────── */

function Play({ game, lang, mode, now, imeWarn, focused, boxRef, onKeyDown, onFocus, onBlur, onBack, onRestart }) {
  const colors = useMemo(() => colorize(game.text, lang), [game.text, lang]);
  const elapsedMs = game.startedAt ? now - game.startedAt : 0;
  const { cpm, accuracy } = scoreOf({ correct: game.correct, mistakes: game.mistakes, elapsedMs });
  const timed = mode === "timed";
  const secondsLeft = Math.max(0, TIMED_SECONDS - Math.floor(elapsedMs / 1000));
  const progress = timed ? (elapsedMs / (TIMED_SECONDS * 1000)) * 100 : (game.pos / game.text.length) * 100;

  // 줄 단위로 나눠 그린다. 60초 도전은 지금 줄부터 4줄만 보인다.
  const lines = useMemo(() => {
    const out = [];
    let start = 0;
    game.text.split("\n").forEach((line) => {
      out.push({ start, end: start + line.length }); // end 위치의 글자가 "\n"
      start += line.length + 1;
    });
    return out;
  }, [game.text]);
  const currentLine = lines.findIndex((l) => game.pos >= l.start && game.pos <= l.end);
  const shown = timed ? lines.slice(Math.max(0, currentLine), Math.max(0, currentLine) + 4) : lines;

  // 지금 줄이 화면 밖으로 나가지 않게
  const curRef = useRef(null);
  useEffect(() => {
    curRef.current?.scrollIntoView({ block: "nearest" });
  }, [currentLine]);

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft size={15} /> 메뉴
        </button>
        <h2 className="font-bold text-slate-800">
          {MODES[mode].emoji} {game.title} <span className="text-sm font-normal text-slate-400">· {LANGS[lang].label}</span>
        </h2>
        <div className="ml-auto flex items-center gap-4 text-sm tabular-nums">
          <Stat label="타수" value={game.startedAt ? cpm : "-"} />
          <Stat label="정확도" value={`${accuracy}%`} />
          <Stat label="콤보" value={game.combo} highlight={game.combo >= 20} />
          <Stat label={timed ? "남은 시간" : "시간"} value={timed ? `${secondsLeft}초` : `${Math.floor(elapsedMs / 1000)}초`} />
          <button onClick={onRestart} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="새 문제로 다시">
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full transition-all ${timed ? "bg-amber-400" : "bg-indigo-500"}`} style={{ width: `${Math.min(100, progress)}%` }} />
      </div>

      {imeWarn && (
        <p className="mb-3 rounded-xl bg-amber-100 px-4 py-2.5 text-sm font-semibold text-amber-900">
          ⌨️ 한글이 입력되고 있어요. <b>한/영 키</b>를 눌러 영어로 바꿔 주세요.
        </p>
      )}

      <div
        ref={boxRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        className="relative max-h-[60vh] overflow-auto rounded-2xl bg-slate-50 p-5 font-mono text-[17px] leading-8 outline-none ring-indigo-300 focus:ring-2"
      >
        {shown.map((l) => {
          const isCurrent = lines.indexOf(l) === currentLine;
          return (
            <div key={l.start} ref={isCurrent ? curRef : null} className="whitespace-pre">
              {Array.from({ length: l.end - l.start + 1 }, (_, k) => {
                const i = l.start + k;
                if (i >= game.text.length) return null;
                return <Char key={i} ch={game.text[i]} color={colors[i]} index={i} game={game} />;
              })}
            </div>
          );
        })}

        {!focused && (
          <button
            onClick={() => boxRef.current?.focus()}
            className="absolute inset-0 flex items-center justify-center rounded-2xl bg-white/70 text-base font-semibold text-indigo-600 backdrop-blur-[1px]"
          >
            여기를 눌러 계속하기
          </button>
        )}
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Enter 를 치면 다음 줄 들여쓰기는 자동으로 채워집니다 · Tab 은 공백 4칸 · Esc 는 메뉴로
        {!game.startedAt && " · 첫 글자를 치면 시간이 시작됩니다"}
      </p>
    </div>
  );
}

function Char({ ch, color, index, game }) {
  const done = index < game.pos;
  const current = index === game.pos;
  const hadError = game.wrongAt.has(index);

  let cls = color;
  if (done) cls += hadError ? " !text-rose-500 underline decoration-rose-300" : "";
  else if (!current) cls += " opacity-40";
  if (current) cls += hadError ? " inline-block bg-rose-200 rounded-sm" : " bg-indigo-200 rounded-sm";
  if (current && hadError) cls += game.flash ? " animate-[shake_0.15s]" : " animate-[shake2_0.15s]";

  if (ch === "\n") {
    // 줄 끝: 지금 쳐야 할 때만 ↵ 를 보여 준다
    return <span className={current ? `${cls} px-0.5 text-indigo-500` : "opacity-0"}>↵</span>;
  }
  if (ch === " " && current) return <span className={cls}>&nbsp;</span>;
  return <span className={cls}>{ch}</span>;
}

function Stat({ label, value, highlight }) {
  return (
    <span className="flex flex-col items-end leading-tight">
      <span className="text-[11px] text-slate-400">{label}</span>
      <span className={`font-bold ${highlight ? "text-amber-500" : "text-slate-800"}`}>{value}</span>
    </span>
  );
}

/* ── 결과 화면 ─────────────────────────────────────── */

function Result({ result, lang, mode, best, drill, onAgain, onNext, onMenu }) {
  const byKey = mistakesByKey(result.byChar);
  const worst = Object.entries(result.byChar)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  // Enter 로 다시 하기 (연습을 빨리 반복하도록)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Enter") (onNext || onAgain)();
      if (e.key === "Escape") onMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onAgain, onNext, onMenu]);

  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">
          {MODES[mode].emoji} {MODES[mode].label}
          {drill && ` ${drill.stage + 1}단계 · ${SYMBOL_STAGES[drill.stage].title}`} 결과{" "}
          <span className="text-sm font-normal text-slate-400">· {LANGS[lang].label}</span>
        </h2>
        {drill && (
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${drill.passed ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
            {drill.passed ? "✓ 통과" : "정확도 90% 이상이면 통과"}
          </span>
        )}
        {!drill && result.isBest && (
          <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-700">
            <Trophy size={15} /> 최고 기록!
          </span>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Big label="타수 (분당 글자)" value={result.cpm} />
        <Big label="정확도" value={`${result.accuracy}%`} />
        <Big label="걸린 시간" value={`${Math.round(result.elapsedMs / 1000)}초`} />
        <Big label="최대 콤보" value={result.maxCombo} />
      </div>

      {!drill && (
        <p className="mt-2 text-xs text-slate-400">
          {best && !result.isBest && `내 최고 기록: ${best.cpm}타 (정확도 ${best.accuracy}%) · `}
          정확도 90% 이상일 때만 최고 기록으로 남습니다.
        </p>
      )}

      <h3 className="mt-6 text-sm font-semibold text-slate-700">자주 틀린 키</h3>
      {worst.length === 0 ? (
        <p className="mt-1 text-sm text-emerald-600">한 번도 안 틀렸어요! 👏</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {worst.map(([ch, n]) => (
              <span key={ch} className="rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-sm text-rose-700 ring-1 ring-rose-200">
                {charLabel(ch)} <span className="text-xs text-rose-400">×{n}</span>
              </span>
            ))}
          </div>
          <Keyboard heat={byKey} fingers={false} className="mt-3 max-w-2xl" />
        </>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {onNext && (
          <button onClick={onNext} className="rounded-xl bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-600">
            다음 단계 (Enter)
          </button>
        )}
        <button
          onClick={onAgain}
          className={`rounded-xl px-5 py-2.5 text-sm font-semibold ${onNext ? "text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50" : "bg-indigo-500 text-white hover:bg-indigo-600"}`}
        >
          한 번 더{onNext ? "" : " (Enter)"}
        </button>
        <button onClick={onMenu} className="rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">
          다른 모드 (Esc)
        </button>
      </div>
    </div>
  );
}

function Big({ label, value }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
    </div>
  );
}
