import { requireRole, fail } from "../../../lib/serverSupabase";

const DOMAIN = "sy.local";
// 로그인 화면에서 아이디 뒤에 @sy.local 을 붙여 쓰므로, 메일 주소로 쓸 수 있는 글자만 받습니다.
const LOGIN_ID = /^[a-z][a-z0-9._-]{2,19}$/;

export async function POST(req) {
  let admin;
  try {
    ({ admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const body = await req.json();
  const loginId = String(body.loginId || "").trim().toLowerCase();
  const { password, name, className } = body;

  if (!LOGIN_ID.test(loginId)) {
    return fail("아이디는 영문 소문자로 시작하고, 영문 소문자·숫자·점(.)·밑줄(_)·하이픈(-)으로 3~20자여야 합니다.");
  }
  if (!password || password.length < 8) {
    return fail("8자 이상의 비밀번호를 입력해 주세요.");
  }

  const email = `${loginId}@${DOMAIN}`;

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    return fail(
      error.message.includes("already")
        ? "이미 있는 아이디입니다."
        : error.message
    );
  }

  const uid = created.user.id;

  const { error: pe } = await admin
    .from("profiles")
    .upsert({ id: uid, role: "teacher", login_id: loginId, name: name || null });
  if (pe) return fail(pe.message);

  // 선생님마다 반 하나를 함께 만들어 둡니다.
  const { error: ce } = await admin.from("classes").insert({
    teacher_id: uid,
    name: className || "우리 반",
    school_year: new Date().getFullYear(),
  });
  if (ce) return fail(ce.message);

  return Response.json({ ok: true, loginId, email });
}
