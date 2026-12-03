"use client";

// 화면 키보드. 손가락별 색, 다음에 칠 키 강조, 틀린 키 깜빡임, 자주 틀린 키 붉게 칠하기에 쓴다.
// 미국식 자판 배열 (한글 자판에서 영어 입력 상태와 같음).

// 손가락: 0 왼손 새끼 · 1 왼손 약지 · 2 왼손 중지 · 3 왼손 검지 · 4 오른손 검지 · 5 오른손 중지 · 6 오른손 약지 · 7 오른손 새끼 · 8 엄지
export const FINGERS = [
  { name: "왼손 새끼손가락", key: "bg-rose-100", dot: "bg-rose-400" },
  { name: "왼손 약지", key: "bg-orange-100", dot: "bg-orange-400" },
  { name: "왼손 중지", key: "bg-amber-100", dot: "bg-amber-400" },
  { name: "왼손 검지", key: "bg-lime-100", dot: "bg-lime-500" },
  { name: "오른손 검지", key: "bg-emerald-100", dot: "bg-emerald-500" },
  { name: "오른손 중지", key: "bg-sky-100", dot: "bg-sky-400" },
  { name: "오른손 약지", key: "bg-indigo-100", dot: "bg-indigo-400" },
  { name: "오른손 새끼손가락", key: "bg-fuchsia-100", dot: "bg-fuchsia-400" },
  { name: "엄지", key: "bg-slate-100", dot: "bg-slate-400" },
];

// 키: id(기본 글자 또는 이름), shift 글자, 너비(칸), 손가락
const K = (id, shift, finger, w = 1) => ({ id, shift, finger, w });
export const LAYOUT = [
  [K("`", "~", 0), K("1", "!", 0), K("2", "@", 1), K("3", "#", 2), K("4", "$", 3), K("5", "%", 3), K("6", "^", 4), K("7", "&", 4), K("8", "*", 5), K("9", "(", 6), K("0", ")", 7), K("-", "_", 7), K("=", "+", 7), K("Backspace", null, 7, 2)],
  [K("Tab", null, 0, 1.5), K("q", "Q", 0), K("w", "W", 1), K("e", "E", 2), K("r", "R", 3), K("t", "T", 3), K("y", "Y", 4), K("u", "U", 4), K("i", "I", 5), K("o", "O", 6), K("p", "P", 7), K("[", "{", 7), K("]", "}", 7), K("\\", "|", 7, 1.5)],
  [K("Caps", null, 0, 1.75), K("a", "A", 0), K("s", "S", 1), K("d", "D", 2), K("f", "F", 3), K("g", "G", 3), K("h", "H", 4), K("j", "J", 4), K("k", "K", 5), K("l", "L", 6), K(";", ":", 7), K("'", '"', 7), K("Enter", null, 7, 2.25)],
  [K("ShiftL", null, 0, 2.25), K("z", "Z", 0), K("x", "X", 1), K("c", "C", 2), K("v", "V", 3), K("b", "B", 3), K("n", "N", 4), K("m", "M", 4), K(",", "<", 5), K(".", ">", 6), K("/", "?", 7), K("ShiftR", null, 7, 2.75)],
  [K("Space", null, 8, 6)],
];

const ALL = LAYOUT.flat();
const LABEL = { Backspace: "⌫", Tab: "Tab", Caps: "Caps", Enter: "Enter", ShiftL: "Shift", ShiftR: "Shift", Space: "" };

// 글자 → { key, shift, finger, shiftKey }  (Shift 는 반대쪽 손으로 누른다)
export function keyFor(ch) {
  if (ch === " ") return { key: ALL.find((k) => k.id === "Space"), shift: false, shiftKey: null };
  if (ch === "\n") return { key: ALL.find((k) => k.id === "Enter"), shift: false, shiftKey: null };
  const k = ALL.find((x) => x.id === ch || x.shift === ch);
  if (!k) return null;
  const shift = k.shift === ch && k.id !== ch;
  return { key: k, shift, shiftKey: shift ? (k.finger <= 3 ? "ShiftR" : "ShiftL") : null };
}

// 다음 키를 어느 손가락으로 치는지 한 줄 안내
export function fingerHint(ch) {
  const f = keyFor(ch);
  if (!f) return null;
  const finger = FINGERS[f.key.finger];
  const keyName = /^[a-z]$/.test(f.key.id) ? f.key.id.toUpperCase() : LABEL[f.key.id] ?? f.key.id;
  return {
    finger,
    text: f.shift
      ? `${f.shiftKey === "ShiftL" ? "왼쪽" : "오른쪽"} Shift + ${keyName} 키 · ${finger.name}`
      : `${keyName === "" ? "Space" : keyName} 키 · ${finger.name}`,
  };
}

/**
 * target: 다음에 칠 글자 (강조) · wrong: 방금 잘못 누른 글자 (빨갛게) · heat: { 기본글자: 틀린 횟수 } (붉게 칠하기)
 * fingers: 손가락 색 보이기
 */
export default function Keyboard({ target = null, wrong = null, heat = null, fingers = true, className = "" }) {
  const t = target != null ? keyFor(target) : null;
  const w = wrong != null ? keyFor(wrong) : null;
  const maxHeat = heat ? Math.max(1, ...Object.values(heat)) : 1;

  return (
    <div className={`select-none rounded-2xl bg-slate-200/70 p-2 ${className}`}>
      {LAYOUT.map((row, r) => (
        <div key={r} className={`flex gap-1 ${r === 4 ? "justify-center" : ""} ${r ? "mt-1" : ""}`}>
          {row.map((k) => {
            const isTarget = t && (t.key.id === k.id || t.shiftKey === k.id);
            const isWrong = w && w.key.id === k.id;
            let tone = fingers ? FINGERS[k.finger].key : "bg-white";
            if (heat) {
              const n = heat[k.id === "Space" ? " " : k.id === "Enter" ? "\n" : k.id] || 0;
              tone = !n ? "bg-white text-slate-400" : n / maxHeat > 0.66 ? "bg-rose-500 text-white" : n / maxHeat > 0.33 ? "bg-rose-300 text-rose-900" : "bg-rose-100 text-rose-800";
            }
            if (isWrong) tone = "bg-rose-500 text-white";
            if (isTarget) tone = "bg-indigo-600 text-white ring-4 ring-indigo-300 z-10";
            const label = LABEL[k.id];
            return (
              <div
                key={k.id}
                style={{ flex: `${k.w} 1 0` }}
                className={`relative flex h-11 min-w-0 flex-col items-center justify-center rounded-lg font-mono text-[11px] leading-tight shadow-[0_1px_0_rgba(15,23,42,0.15)] transition ${tone} ${
                  isTarget ? "scale-105" : ""
                }`}
              >
                {label !== undefined ? (
                  <span className="font-sans text-[11px] font-semibold">{label}</span>
                ) : /^[a-z]$/.test(k.id) ? (
                  <span className="text-sm font-semibold">{k.shift}</span>
                ) : (
                  <>
                    <span className={isTarget && t?.shift ? "text-sm font-bold" : "opacity-70"}>{k.shift}</span>
                    <span className={isTarget && !t?.shift ? "text-sm font-bold" : ""}>{k.id}</span>
                  </>
                )}
                {(k.id === "f" || k.id === "j") && <span className="absolute bottom-1 h-0.5 w-3 rounded bg-current opacity-50" />}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// 손가락 색 범례
export function FingerLegend() {
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
      {FINGERS.map((f) => (
        <span key={f.name} className="flex items-center gap-1">
          <span className={`h-2.5 w-2.5 rounded-full ${f.dot}`} />
          {f.name}
        </span>
      ))}
    </div>
  );
}
