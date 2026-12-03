// 코딩 타자연습의 문제 만들기·점수 계산·기록 저장 (화면과 상관없는 순수 함수).
import { LINES, PROGRAMS, SYMBOLS } from "./content";

const TIMED_SECONDS = 60;
export { TIMED_SECONDS };

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 한 판의 문제. { title, text } — text 의 "\n" 은 Enter 로 친다.
export function makeRound(lang, mode, lastTitle = null) {
  if (mode === "symbols") {
    // 기호 묶음을 섞어 한 줄에 8개씩 5줄
    const lines = [];
    for (let l = 0; l < 5; l++) {
      const picks = [];
      for (let k = 0; k < 8; k++) picks.push(SYMBOLS[lang][Math.floor(Math.random() * SYMBOLS[lang].length)]);
      lines.push(picks.join(" "));
    }
    return { title: "기호 연습", text: lines.join("\n") };
  }
  if (mode === "lines") {
    return { title: "한 줄 코드 10개", text: shuffle(LINES[lang]).slice(0, 10).join("\n") };
  }
  if (mode === "program") {
    // 방금 한 문제는 피해서 고른다
    const pool = PROGRAMS[lang].filter((p) => p.title !== lastTitle);
    const p = pool[Math.floor(Math.random() * pool.length)];
    return { title: p.title, text: p.code };
  }
  // 60초 도전: 시간 안에 다 칠 수 없을 만큼 길게
  const many = [];
  while (many.length < 40) many.push(...shuffle(LINES[lang]));
  return { title: "60초 도전", text: many.slice(0, 40).join("\n") };
}

// Enter 를 친 직후(pos 가 줄의 맨 앞) 그 줄의 들여쓰기 공백을 자동으로 건너뛴다.
export function skipIndent(text, pos) {
  let p = pos;
  while (text[p] === " ") p++;
  return p;
}

// 분당 글자 수와 정확도
export function scoreOf({ correct, mistakes, elapsedMs }) {
  const minutes = Math.max(elapsedMs, 1000) / 60000;
  const cpm = Math.round(correct / minutes);
  const total = correct + mistakes;
  const accuracy = total === 0 ? 100 : Math.round((correct / total) * 1000) / 10;
  return { cpm, accuracy };
}

/* ── 개인 최고 기록 (이 브라우저에만 저장) ───────── */

const bestKey = (lang, mode) => `typing.best.${lang}.${mode}`;

export function loadBest(lang, mode) {
  try {
    return JSON.parse(localStorage.getItem(bestKey(lang, mode)) || "null");
  } catch {
    return null;
  }
}

// 정확도 90% 이상일 때만 최고 기록으로 인정한다 (마구 치는 것 방지). 새 기록이면 true.
export function saveIfBest(lang, mode, result) {
  if (result.accuracy < 90) return false;
  const prev = loadBest(lang, mode);
  if (prev && prev.cpm >= result.cpm) return false;
  try {
    localStorage.setItem(bestKey(lang, mode), JSON.stringify({ ...result, at: new Date().toISOString() }));
  } catch {
    /* 저장 못 해도 게임은 계속 */
  }
  return true;
}

/* ── 키보드 그림 (자주 틀린 키 표시용) ───────────── */

// [기본 글자, Shift 글자]
export const KEY_ROWS = [
  [["`", "~"], ["1", "!"], ["2", "@"], ["3", "#"], ["4", "$"], ["5", "%"], ["6", "^"], ["7", "&"], ["8", "*"], ["9", "("], ["0", ")"], ["-", "_"], ["=", "+"]],
  [["q", "Q"], ["w", "W"], ["e", "E"], ["r", "R"], ["t", "T"], ["y", "Y"], ["u", "U"], ["i", "I"], ["o", "O"], ["p", "P"], ["[", "{"], ["]", "}"], ["\\", "|"]],
  [["a", "A"], ["s", "S"], ["d", "D"], ["f", "F"], ["g", "G"], ["h", "H"], ["j", "J"], ["k", "K"], ["l", "L"], [";", ":"], ["'", '"']],
  [["z", "Z"], ["x", "X"], ["c", "C"], ["v", "V"], ["b", "B"], ["n", "N"], ["m", "M"], [",", "<"], [".", ">"], ["/", "?"]],
];

// 글자별 틀린 횟수 → 키별 틀린 횟수 (Shift 글자도 같은 키로 모음)
export function mistakesByKey(byChar) {
  const out = {};
  KEY_ROWS.flat().forEach(([base, shift]) => {
    const n = (byChar[base] || 0) + (byChar[shift] || 0);
    if (n) out[base] = n;
  });
  if (byChar[" "]) out[" "] = byChar[" "];
  if (byChar["\n"]) out["\n"] = byChar["\n"];
  return out;
}

export function charLabel(ch) {
  if (ch === " ") return "Space";
  if (ch === "\n") return "Enter";
  return ch;
}
