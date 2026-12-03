import { ImageResponse } from "next/og";
import { BrandMark } from "../lib/brandMark";

// 카카오톡·문자 등에 주소를 보냈을 때 뜨는 미리보기 그림 (1200×630)
export const alt = "comedu - 수업 도구 모음";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TITLE = "comedu";
const SUBTITLE = "학교 수업 도구 모음";
const ITEMS = ["실습 코딩", "공유 메모", "반편성", "화면 모니터"];

// 그림을 만드는 기본 글꼴에는 한글이 없어서, 쓰는 글자만 담은 한글 글꼴을 받아 씁니다.
async function loadKoreanFont(text) {
  const css = await (
    await fetch(`https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&text=${encodeURIComponent(text)}`)
  ).text();
  const url = css.match(/src: url\((.+?)\) format/)?.[1];
  if (!url) throw new Error("한글 글꼴 주소를 찾지 못했습니다");
  return (await fetch(url)).arrayBuffer();
}

export default async function OpengraphImage() {
  const text = [TITLE, SUBTITLE, ...ITEMS, "comedu.app", "·"].join("");
  let fonts = [];
  try {
    fonts = [{ name: "NotoSansKR", data: await loadKoreanFont(text), weight: 700, style: "normal" }];
  } catch {
    // 글꼴을 못 받아도 그림은 만들어지게 둡니다 (한글이 네모로 나올 수 있음)
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: "linear-gradient(135deg, #e0f2fe 0%, #ede9fe 55%, #fef3c7 100%)",
          fontFamily: "NotoSansKR",
          color: "#0f172a",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <BrandMark size={140} radius={32} />
          <div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -2 }}>{TITLE}</div>
        </div>
        <div style={{ marginTop: 36, fontSize: 52, fontWeight: 700, color: "#334155" }}>{SUBTITLE}</div>
        <div style={{ marginTop: 28, display: "flex", gap: 16 }}>
          {ITEMS.map((item) => (
            <div
              key={item}
              style={{
                padding: "12px 28px",
                borderRadius: 999,
                background: "rgba(255,255,255,0.85)",
                fontSize: 34,
                fontWeight: 700,
                color: "#4f46e5",
              }}
            >
              {item}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 44, fontSize: 30, color: "#64748b" }}>comedu.app</div>
      </div>
    ),
    { ...size, fonts }
  );
}
