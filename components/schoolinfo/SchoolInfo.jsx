"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, School, UtensilsCrossed, CalendarClock, X } from "lucide-react";

// 로그인 화면 아래에 보이는 "오늘의 급식 · 시간표". 자료는 NEIS(교육청)에서 /api/neis 를 거쳐 가져옵니다.
// 기본 학교의 오늘 자료(initial)는 서버가 미리 가져와 넘겨주므로, 처음 열 때는 기다리지 않고 바로 보입니다.
// 고른 학교·학년·반은 이 브라우저에 기억합니다.
import { schoolYear, todayKST, ymd } from "../../lib/schoolDefaults";

const PREF_KEY = "comedu.schoolinfo";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function shiftDate(iso, days) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("sv-SE");
}
function dateLabel(iso) {
  const d = new Date(iso + "T12:00:00");
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

async function api(params) {
  const res = await fetch("/api/neis?" + new URLSearchParams(params));
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "정보를 가져오지 못했습니다.");
  return json;
}

export default function SchoolInfo({ initial }) {
  // 처음에는 서버가 그린 것과 똑같이 기본 학교로 그리고, 화면이 뜬 뒤 저장된 학교·학년·반으로 바꾼다
  const [school, setSchool] = useState(initial.school);
  const [grade, setGrade] = useState(initial.grade);
  const [cls, setCls] = useState(initial.cls);
  const [date, setDate] = useState(initial.date);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const today = todayKST();
    if (today !== initial.date) setDate(today); // 서버가 만든 화면이 어제 것이면 오늘로
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
      if (p.school) setSchool(p.school);
      if (p.grade) setGrade(p.grade);
      if (p.cls) setCls(p.cls);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 지금 보는 조건이 서버가 미리 가져온 조건과 같으면 그 자료를 바로 쓴다
  const sameSchool = school.office === initial.school.office && school.code === initial.school.code;
  const seed = {
    meals: sameSchool && date === initial.date ? initial.meals : null,
    classes: sameSchool && schoolYear(date) === schoolYear(initial.date) && grade === initial.grade ? initial.classes : null,
    timetable: sameSchool && date === initial.date && grade === initial.grade && cls === initial.cls ? initial.timetable : null,
  };

  function save(next) {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ school, grade, cls, ...next }));
    } catch {}
  }

  const today = todayKST();

  return (
    <section className="mx-auto mt-8 max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <School size={19} className="text-indigo-500" /> {school.name}
        </h2>
        <button onClick={() => setPicking(true)} className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50">
          학교 바꾸기
        </button>

        <div className="ml-auto flex items-center gap-1 rounded-xl bg-white p-1 shadow-sm">
          <button onClick={() => setDate(shiftDate(date, -1))} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="어제">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[110px] text-center text-sm font-semibold text-slate-700">{dateLabel(date)}</span>
          <button onClick={() => setDate(shiftDate(date, 1))} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" title="내일">
            <ChevronRight size={16} />
          </button>
          {date !== today && (
            <button onClick={() => setDate(today)} className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50">
              오늘
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <MealCard school={school} date={date} seed={seed.meals} />
        <TimetableCard
          school={school}
          date={date}
          grade={grade}
          cls={cls}
          seed={seed}
          onGrade={(g) => {
            setGrade(g);
            save({ grade: g });
          }}
          onClass={(c) => {
            setCls(c);
            save({ cls: c });
          }}
        />
      </div>
      <p className="mt-2 text-right text-[11px] text-slate-400">자료: 교육청 NEIS 교육정보 개방 포털</p>

      {picking && (
        <SchoolPicker
          onClose={() => setPicking(false)}
          onPick={(s) => {
            setSchool(s);
            setGrade("1");
            setCls("1");
            save({ school: s, grade: "1", cls: "1" });
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}

/* ── 급식 ─────────────────────────────────────────── */

function MealCard({ school, date, seed }) {
  const [state, setState] = useState(seed ? { meals: seed } : { loading: true });

  useEffect(() => {
    if (seed) return setState({ meals: seed });
    let alive = true;
    setState({ loading: true });
    api({ kind: "meal", office: school.office, school: school.code, date: ymd(date) })
      .then((r) => alive && setState({ meals: r.meals }))
      .catch((e) => alive && setState({ error: e.message }));
    return () => {
      alive = false;
    };
  }, [school.office, school.code, date]);

  return (
    <Card icon={UtensilsCrossed} title="급식" tint="text-orange-500">
      {state.loading ? (
        <LinesSkeleton rows={6} />
      ) : state.error ? (
        <Muted>{state.error}</Muted>
      ) : state.meals.length === 0 ? (
        <Muted>급식이 없는 날이에요.</Muted>
      ) : (
        <div className="space-y-3">
          {state.meals.map((m) => (
            <div key={m.type}>
              {state.meals.length > 1 && <p className="mb-1 text-xs font-semibold text-orange-500">{m.type}</p>}
              <ul className="space-y-0.5 text-[15px] text-slate-700">
                {m.dishes.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
              {m.calories && <p className="mt-1.5 text-xs text-slate-400">{m.calories}</p>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ── 시간표 ───────────────────────────────────────── */

function TimetableCard({ school, date, grade, cls, seed, onGrade, onClass }) {
  const year = schoolYear(date);
  const grades = school.level === "초등학교" ? ["1", "2", "3", "4", "5", "6"] : ["1", "2", "3"];
  const [classes, setClasses] = useState(seed.classes || []);
  const [state, setState] = useState(seed.timetable ? seed.timetable : { loading: true });

  // 학년이 바뀌면 그 학년의 반 목록
  useEffect(() => {
    if (seed.classes) return setClasses(seed.classes);
    let alive = true;
    api({ kind: "classes", office: school.office, school: school.code, year, grade })
      .then((r) => {
        if (!alive) return;
        setClasses(r.classes);
        if (r.classes.length && !r.classes.includes(cls)) onClass(r.classes[0]);
      })
      .catch(() => alive && setClasses([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.office, school.code, year, grade]);

  useEffect(() => {
    if (seed.timetable) return setState(seed.timetable);
    let alive = true;
    setState({ loading: true });
    api({ kind: "timetable", office: school.office, school: school.code, level: school.level, year, grade, class: cls, date: ymd(date) })
      .then((r) => alive && setState(r))
      .catch((e) => alive && setState({ error: e.message }));
    return () => {
      alive = false;
    };
  }, [school.office, school.code, school.level, year, grade, cls, date]);

  const select = "rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700";

  return (
    <Card
      icon={CalendarClock}
      title="시간표"
      tint="text-sky-500"
      right={
        <div className="flex items-center gap-1">
          <select value={grade} onChange={(e) => onGrade(e.target.value)} className={select} aria-label="학년">
            {grades.map((g) => (
              <option key={g} value={g}>
                {g}학년
              </option>
            ))}
          </select>
          <select value={cls} onChange={(e) => onClass(e.target.value)} className={select} aria-label="반">
            {(classes.length ? classes : [cls]).map((c) => (
              <option key={c} value={c}>
                {c}반
              </option>
            ))}
          </select>
        </div>
      }
    >
      {state.loading ? (
        <LinesSkeleton rows={6} />
      ) : state.error ? (
        <Muted>{state.error}</Muted>
      ) : state.periods.length === 0 ? (
        <Muted>시간표가 없는 날이에요. (주말·방학이거나 아직 올라오지 않았어요)</Muted>
      ) : (
        <>
          <ol className="divide-y divide-slate-100">
            {state.periods.map((p) => (
              <li key={p.period} className="flex items-center gap-3 py-1.5 text-[15px]">
                <span className="w-10 shrink-0 text-xs font-semibold text-sky-500">{p.period}교시</span>
                <span className="text-slate-700">{p.subject || "-"}</span>
              </li>
            ))}
          </ol>
          {state.truncated && <p className="mt-2 text-xs text-amber-600">뒤 교시가 더 있어요. (사이트에 NEIS 인증키를 넣으면 모두 보입니다)</p>}
        </>
      )}
    </Card>
  );
}

/* ── 학교 고르기 ───────────────────────────────────── */

function SchoolPicker({ onPick, onClose }) {
  const [q, setQ] = useState("");
  const [state, setState] = useState({});

  async function search(e) {
    e?.preventDefault();
    if (q.trim().length < 2) return setState({ error: "학교 이름을 두 글자 이상 입력해 주세요." });
    setState({ loading: true });
    try {
      const r = await api({ kind: "schools", q: q.trim() });
      setState({ schools: r.schools });
    } catch (err) {
      setState({ error: err.message });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">학교 찾기</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={search} className="flex gap-2">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="학교 이름 (예: 세연중)"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[15px] outline-none focus:border-indigo-300 focus:bg-white"
          />
          <button className="flex items-center gap-1 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white hover:bg-indigo-600">
            <Search size={15} /> 찾기
          </button>
        </form>

        <div className="mt-3 max-h-80 overflow-auto">
          {state.loading && <Muted>찾는 중…</Muted>}
          {state.error && <p className="py-2 text-sm text-rose-600">{state.error}</p>}
          {state.schools?.length === 0 && <Muted>찾는 학교가 없어요.</Muted>}
          {state.schools?.map((s) => (
            <button
              key={s.office + s.code}
              onClick={() => onPick(s)}
              className="block w-full rounded-xl px-3 py-2.5 text-left hover:bg-indigo-50"
            >
              <span className="font-semibold text-slate-800">{s.name}</span>
              <span className="ml-2 text-xs text-slate-400">{s.level}</span>
              <span className="block text-xs text-slate-500">{s.address || s.officeName}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── 작은 부품 ─────────────────────────────────────── */

// 카드는 내용이 오기 전후로 높이가 크게 바뀌지 않도록 최소 높이를 둔다
function Card({ icon: Icon, title, tint, right, children }) {
  return (
    <div className="min-h-[300px] rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-bold text-slate-800">
          <Icon size={17} className={tint} /> {title}
        </h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function LinesSkeleton({ rows }) {
  return (
    <div className="animate-pulse space-y-3 py-1" aria-label="불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-4 rounded bg-slate-100" style={{ width: `${55 + ((i * 37) % 40)}%` }} />
      ))}
    </div>
  );
}

function Muted({ children }) {
  return <p className="py-6 text-center text-sm text-slate-400">{children}</p>;
}
