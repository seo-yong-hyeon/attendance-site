"use client";

// 코드 쓰는 칸. Tab 은 공백 4칸, Enter 는 윗줄 들여쓰기를 이어 갑니다
// (Python 은 ':' 로, C 는 '{' 로 끝나면 한 칸 더). Ctrl+Z 되돌리기가 되도록 insertText 로 넣습니다.
// onRun 을 주면 Ctrl+Enter 로 실행합니다.
export default function CodeArea({ value, onChange, language = "python", readOnly, onRun, className = "", ...rest }) {
  function insert(t, text) {
    // execCommand 가 되는 브라우저에서는 되돌리기 기록이 남습니다.
    if (document.execCommand?.("insertText", false, text)) return;
    const { selectionStart: s, selectionEnd: e, value: v } = t;
    onChange(v.slice(0, s) + text + v.slice(e));
    requestAnimationFrame(() => t.setSelectionRange(s + text.length, s + text.length));
  }

  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return;
    if (onRun && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onRun();
      return;
    }
    if (readOnly) return;
    const t = e.currentTarget;
    if (e.key === "Tab" && !e.shiftKey) {
      e.preventDefault();
      insert(t, "    ");
    } else if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
      const before = t.value.slice(0, t.selectionStart);
      const line = before.slice(before.lastIndexOf("\n") + 1);
      let indent = line.match(/^[ \t]*/)[0];
      const trimmed = line.trimEnd();
      if ((language === "python" && trimmed.endsWith(":")) || (language === "c" && trimmed.endsWith("{"))) indent += "    ";
      e.preventDefault();
      insert(t, "\n" + indent);
    }
  }

  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      readOnly={readOnly}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      className={`w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-[14px] leading-6 text-slate-800 focus:border-violet-400 focus:outline-none read-only:bg-slate-100 ${className}`}
      {...rest}
    />
  );
}
