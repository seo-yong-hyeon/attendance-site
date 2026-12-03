// 아주 간단한 문법 색칠: 글자마다 색 클래스를 하나씩 돌려준다 (글자 단위로 그리기 때문).
// 주석 → 문자열 → 숫자 → 예약어/함수 순서로만 구분한다. 연습용으로는 이 정도면 충분하다.

const KEYWORDS = {
  python: new Set("and as break class continue def elif else False for from if import in is lambda None not or pass return True while with".split(" ")),
  c: new Set("break case char const continue default do double else float for if int long return short sizeof static struct switch unsigned void while".split(" ")),
};

const C = {
  plain: "text-slate-800",
  keyword: "text-violet-600",
  string: "text-emerald-600",
  number: "text-amber-600",
  comment: "text-slate-400",
  func: "text-sky-600",
  pre: "text-rose-500",
};

export function colorize(text, lang) {
  const out = new Array(text.length).fill(C.plain);
  const kw = KEYWORDS[lang] || new Set();
  const paint = (from, to, cls) => {
    for (let k = from; k < to; k++) out[k] = cls;
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const rest = text.slice(i);

    // 주석
    if ((lang === "python" && ch === "#") || (lang === "c" && rest.startsWith("//"))) {
      const end = text.indexOf("\n", i);
      const to = end < 0 ? text.length : end;
      paint(i, to, C.comment);
      i = to;
      continue;
    }
    // C 전처리 (#include …)
    if (lang === "c" && ch === "#" && (i === 0 || text[i - 1] === "\n")) {
      const m = rest.match(/^#\w+/);
      if (m) {
        paint(i, i + m[0].length, C.pre);
        i += m[0].length;
        continue;
      }
    }
    // 문자열 (줄 안에서만, \ 다음 글자는 건너뜀)
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== ch && text[j] !== "\n") j += text[j] === "\\" ? 2 : 1;
      const to = Math.min(text.length, j + 1);
      paint(i, to, C.string);
      i = to;
      continue;
    }
    // 숫자
    const num = rest.match(/^\d+(\.\d+)?/);
    if (num && !/[\w]/.test(text[i - 1] || "")) {
      paint(i, i + num[0].length, C.number);
      i += num[0].length;
      continue;
    }
    // 낱말: 예약어, 함수 이름(뒤에 괄호)
    const word = rest.match(/^[A-Za-z_]\w*/);
    if (word) {
      const w = word[0];
      const after = text.slice(i + w.length).match(/^\s*\(/);
      if (kw.has(w)) paint(i, i + w.length, C.keyword);
      else if (after) paint(i, i + w.length, C.func);
      i += w.length;
      continue;
    }
    i++;
  }
  return out;
}
