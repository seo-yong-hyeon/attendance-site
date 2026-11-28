"use client";

import { useEffect, useRef, useState } from "react";

// 실습 코딩은 바탕화면용 독립 프로그램(public/playground/index.html)을 그대로 끼워 넣습니다.
// 한 파일만 고치면 홈페이지와 독립 프로그램이 같이 바뀝니다.
export default function CodingFrame() {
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
