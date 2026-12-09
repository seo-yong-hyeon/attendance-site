"use client";

import { useEffect, useRef, useState } from "react";
import { getCodingLock } from "../lib/db";

// 실습 코딩은 바탕화면용 독립 프로그램(public/playground/index.html)을 그대로 끼워 넣습니다.
// 한 파일만 고치면 홈페이지와 독립 프로그램이 같이 바뀝니다.
// 수행평가 중 관리자가 잠가 두면 선생님·관리자가 아닌 사람에게는 잠금 안내만 보여 줍니다
// (서버의 middleware.js 도 실습 코딩 파일을 내어 주지 않습니다).
export default function CodingFrame() {
  // null: 확인 중, { allowed, message }
  // 확인이 끝나기를 기다리지 않고 실습 화면을 바로 불러옵니다. 잠겨 있으면 어차피 서버(middleware)가
  // 실습 화면 대신 잠금 안내를 보내고, 확인이 끝나면 아래 LockedNotice 로 바뀝니다.
  const [lock, setLock] = useState(null);
  const [frameKey, setFrameKey] = useState(0);

  async function check() {
    let next;
    try {
      next = await getCodingLock();
    } catch {
      next = { allowed: true }; // 확인하지 못하면 화면은 열고, 서버가 막습니다
    }
    // 잠긴 동안 선생님이면 이 확인으로 통행증 쿠키를 막 받았을 수 있습니다.
    // 쿠키 없이 먼저 불러온 실습 화면은 잠금 안내였을 테니 한 번 다시 불러옵니다.
    if (next.locked && next.allowed) setFrameKey((k) => k + 1);
    setLock(next);
  }

  useEffect(() => {
    check();
    // 열어 둔 화면에서 실행하다가 잠긴 걸 알게 되면 안쪽 화면이 알려 줍니다.
    const onMessage = (e) => {
      if (e.origin === location.origin && e.data?.type === "coding-locked") check();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (lock && !lock.allowed) return <LockedNotice message={lock.message} onRetry={check} />;
  return (
    <>
      {lock?.locked && (
        <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          🔒 지금 학생들에게는 실습 코딩이 잠겨 있습니다. 선생님·관리자라서 쓸 수 있습니다.
        </p>
      )}
      <Frame key={frameKey} />
    </>
  );
}

function LockedNotice({ message, onRetry }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white px-6 py-10 text-center shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
      <div className="text-4xl" aria-hidden>
        🔒
      </div>
      <h2 className="mt-3 text-xl font-bold text-slate-900">실습 코딩이 잠겨 있습니다</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{message}</p>
      <button onClick={onRetry} className="mt-5 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
        다시 확인
      </button>
    </div>
  );
}

function Frame() {
  const frameRef = useRef(null);
  const [height, setHeight] = useState(760);

  // 같은 사이트의 파일이라 안쪽 내용 높이를 직접 재서 스크롤바 없이 딱 맞춥니다.
  useEffect(() => {
    const frame = frameRef.current;
    let observer = null;

    function attach() {
      const wrap = frame.contentDocument?.querySelector(".wrap");
      if (!wrap) return;
      const measure = () => setHeight(Math.ceil(wrap.getBoundingClientRect().height));
      measure();
      observer?.disconnect();
      observer = new ResizeObserver(measure);
      observer.observe(wrap);
    }

    if (frame.contentDocument?.readyState === "complete") attach();
    frame.addEventListener("load", attach);
    return () => {
      frame.removeEventListener("load", attach);
      observer?.disconnect();
    };
  }, []);

  return (
    <iframe
      ref={frameRef}
      src="/playground/index.html?embed"
      title="실습 코딩"
      style={{ height }}
      className="block w-full border-0 bg-transparent"
    />
  );
}
