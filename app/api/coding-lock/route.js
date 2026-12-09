import { createClient } from "@supabase/supabase-js";
import { adminClient, requireRole, fail } from "../../../lib/serverSupabase";
import { LOCK_KEY, LOCK_MESSAGE, PASS_COOKIE, PASS_SECONDS, checkPass, makePass, readCodingLock } from "../../../lib/codingLock";

export const dynamic = "force-dynamic";

// 실습 코딩 잠금 상태.
//   GET                → { locked, allowed, message }   (실습 코딩 화면이 실행 직전에 물어봄. 통행증 쿠키로 판단)
//   GET ?session=1     → 위와 같고, 로그인 정보(Authorization)로 선생님인지 다시 보고 통행증 쿠키를 주거나 거둡니다
//   POST { locked }    → 관리자만: 잠그기 / 풀기
export async function GET(req) {
  const fromSession = new URL(req.url).searchParams.has("session");

  // 잠금 상태와 선생님 확인은 서로 기다릴 필요가 없어서 동시에 물어봅니다 (차례로 하면 그만큼 느려짐).
  const [locked, staff] = await Promise.all([
    readCodingLock(),
    fromSession ? isStaff(req) : checkPass(req.cookies.get(PASS_COOKIE)?.value),
  ]);

  const res = Response.json(
    { locked, allowed: !locked || staff, message: locked ? LOCK_MESSAGE : "" },
    { headers: { "Cache-Control": "no-store" } }
  );
  if (fromSession) {
    const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
    res.headers.append(
      "Set-Cookie",
      staff
        ? `${PASS_COOKIE}=${await makePass()}; Path=/; Max-Age=${PASS_SECONDS}; HttpOnly; SameSite=Lax${secure}`
        : `${PASS_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`
    );
  }
  return res;
}

export async function POST(req) {
  let user, admin;
  try {
    ({ user, admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const body = await req.json().catch(() => ({}));
  if (typeof body.locked !== "boolean") return fail("요청 형식이 올바르지 않습니다.");

  const { error } = await admin
    .from("site_settings")
    .upsert({ key: LOCK_KEY, value: { locked: body.locked }, updated_at: new Date().toISOString(), updated_by: user.id });
  if (error) {
    if (/site_settings/.test(error.message || ""))
      return fail("잠금 설정 표가 아직 없습니다. Supabase SQL Editor 에서 supabase/migrations/010_coding_lock.sql 을 먼저 실행해 주세요.", 500);
    return fail(error.message, 500);
  }
  return Response.json({ locked: await readCodingLock() });
}

// 로그인한 사람이 관리자·선생님인지 (006 의 is_staff 와 같은 기준). 로그인 안 했거나 학생이면 false.
async function isStaff(req) {
  const token = (req.headers.get("authorization") || "").replace("Bearer ", "");
  if (!token) return false;
  try {
    const asUser = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const {
      data: { user },
    } = await asUser.auth.getUser();
    if (!user) return false;

    const admin = adminClient();
    const [{ data: profile }, { data: cls }] = await Promise.all([
      admin.from("profiles").select("role").eq("id", user.id).maybeSingle(),
      admin.from("classes").select("id").eq("teacher_id", user.id).limit(1),
    ]);
    return ["master", "teacher"].includes(profile?.role) || !!cls?.length;
  } catch {
    return false;
  }
}
