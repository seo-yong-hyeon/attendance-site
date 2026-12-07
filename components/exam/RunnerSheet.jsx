"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { X } from "lucide-react";

// 수행평가 화면 아래에 붙는 실행 결과 창.
// 실습 코딩 실행기(public/playground/index.html?runner)를 한 번만 띄워 두고 코드를 넘겨 실행합니다.
// 코드는 학생 브라우저 안에서만 실행되고 서버로 가지 않습니다.
// 창을 닫아도 실행기는 그대로 두어, 다시 실행할 때 컴파일러를 또 내려받지 않습니다.
export const SHEET_HEIGHT = "42vh";

const RunnerSheet = forwardRef(function RunnerSheet({ onOpenChange }, ref) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const frame = useRef(null);
  const ready = useRef(null); // 실행기가 다 뜨면 풀리는 약속

  function show(v) {
    setOpen(v);
    onOpenChange?.(v);
  }

  useImperativeHandle(ref, () => ({
    async run(label, language, code) {
      setTitle(label);
      show(true);
      if (!ready.current) {
        let resolve;
        ready.current = new Promise((r) => (resolve = r));
        ready.current.resolve = resolve;
        setMounted(true);
      }
      await ready.current;
      frame.current?.contentWindow?.runFromParent?.(language, code);
    },
  }));

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 flex flex-col border-t border-slate-200 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.12)] transition-transform ${
        open ? "translate-y-0" : "translate-y-full"
      }`}
      style={{ height: SHEET_HEIGHT }}
      aria-hidden={!open}
    >
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2">
        <span className="text-sm font-semibold text-slate-800">{title} 실행 결과</span>
        <span className="text-xs text-slate-400">내 컴퓨터에서만 실행되고, 제출과는 상관없습니다.</span>
        <button onClick={() => show(false)} className="ml-auto rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800" title="결과 창 닫기">
          <X size={18} />
        </button>
      </div>
      <iframe
        ref={frame}
        src="/playground/index.html?runner"
        title="실행 결과"
        className="min-h-0 w-full flex-1 border-0"
        onLoad={() => ready.current?.resolve()}
      />
    </div>
  );
});

export default RunnerSheet;
