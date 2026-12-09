// 실습 코딩 잠금 (서버 전용: middleware.js, app/api/coding-lock). 브라우저 코드에서 import 하지 마세요.
// middleware 에서도 돌아가야 해서 supabase-js 없이 fetch 와 Web Crypto 만 씁니다.

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const LOCK_KEY = "coding_lock";
export const LOCK_MESSAGE = "수행평가 중이라 실습 코딩이 잠겨 있습니다. 선생님이 잠금을 풀면 다시 쓸 수 있습니다.";

// 지금 잠겨 있는지. 표가 아직 없거나(010 SQL 실행 전) DB 에 닿지 못하면 잠기지 않은 것으로 봅니다.
export async function readCodingLock() {
  try {
    const res = await fetch(`${URL}/rest/v1/site_settings?key=eq.${LOCK_KEY}&select=value`, {
      headers: { apikey: ANON, Authorization: `Bearer ${ANON}` },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const rows = await res.json();
    return rows[0]?.value?.locked === true;
  } catch {
    return false;
  }
}

// ── 선생님 통행증 ───────────────────────────────
// 실습 코딩 화면은 정적 파일이라 로그인 정보를 볼 수 없어서,
// 선생님·관리자가 로그인한 채로 /coding 에 들어오면 서버가 서명한 쿠키를 줍니다.
// 잠긴 동안 middleware 는 이 쿠키가 있는 사람만 실습 코딩 파일을 내어 줍니다.
export const PASS_COOKIE = "coding_pass";
export const PASS_SECONDS = 6 * 60 * 60;

const enc = new TextEncoder();

async function sign(text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("coding-pass:" + text)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function makePass() {
  const exp = Math.floor(Date.now() / 1000) + PASS_SECONDS;
  return `${exp}.${await sign(String(exp))}`;
}

export async function checkPass(value) {
  if (!SECRET || !value) return false;
  const [exp, sig] = String(value).split(".");
  if (!/^\d+$/.test(exp || "") || Number(exp) < Date.now() / 1000) return false;
  return sig === (await sign(exp));
}
