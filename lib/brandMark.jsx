// 사이트 아이콘 그림: 검은 둥근 사각형 안의 흰 "c" (상단 로고와 같은 모양).
// app/icon.jsx, app/apple-icon.jsx 가 크기만 바꿔 씁니다.
export function BrandMark({ size, radius }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0f172a",
        borderRadius: radius,
        color: "white",
        fontSize: size * 0.62,
        fontWeight: 800,
        lineHeight: 1,
        paddingBottom: size * 0.08,
      }}
    >
      c
    </div>
  );
}
