import { NextResponse } from "next/server";
import { LOCK_MESSAGE, PASS_COOKIE, checkPass, readCodingLock } from "./lib/codingLock";

// 실습 코딩 잠금: 잠긴 동안에는 실습 코딩 파일(public/playground/index.html)을 서버가 내어 주지 않습니다.
// 화면만 숨기는 게 아니라, 주소를 직접 쳐서 들어와도 여기서 막힙니다.
//   - 선생님·관리자(통행증 쿠키가 있는 사람)는 그대로 씁니다
//   - 수행평가 화면 아래 실행 결과 창(?runner)은 /exam 화면 안에서 불렀을 때만 열어 줍니다
export async function middleware(req) {
  if (!(await readCodingLock())) return NextResponse.next();
  if (await checkPass(req.cookies.get(PASS_COOKIE)?.value)) return NextResponse.next();
  if (isExamRunner(req)) return NextResponse.next();

  return new NextResponse(lockedPage(), {
    status: 403,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function isExamRunner(req) {
  if (!req.nextUrl.searchParams.has("runner")) return false;
  if (req.headers.get("sec-fetch-dest") !== "iframe") return false;
  if (req.headers.get("sec-fetch-site") !== "same-origin") return false;
  try {
    const ref = new URL(req.headers.get("referer") || "");
    return ref.origin === req.nextUrl.origin && /^\/exam(\/|$)/.test(ref.pathname) && !/^\/exam\/manage/.test(ref.pathname);
  } catch {
    return false;
  }
}

function lockedPage() {
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>실습 코딩 잠김</title>
<style>body{margin:0;font-family:Pretendard,system-ui,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:16px;box-sizing:border-box}
.box{max-width:420px;background:#fff;border-radius:20px;box-shadow:0 4px 20px rgba(15,23,42,.08);padding:32px 28px;text-align:center}
.e{font-size:40px}h1{font-size:20px;margin:12px 0 8px}p{color:#475569;line-height:1.6;margin:0}</style></head>
<body><div class="box"><div class="e">🔒</div><h1>실습 코딩이 잠겨 있습니다</h1><p>${LOCK_MESSAGE}</p></div></body></html>`;
}

export const config = {
  matcher: ["/playground/:path*"],
};
