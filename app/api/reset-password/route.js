import { requireRole, fail } from "../../../lib/serverSupabase";

const STUDENT_DOMAIN = "class.local";
const DEFAULT_PIN = "000000";

// 마스터가 비밀번호를 잊은 계정의 비밀번호를 바꿔 줍니다.
//   { kind: "student", code }              → 000000 으로 되돌림
//   { kind: "teacher", id, password }      → 마스터가 정한 새 비밀번호 (8자 이상)
export async function POST(req) {
  let admin;
  try {
    ({ admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const body = await req.json();

  if (body.kind === "student") {
    const code = String(body.code || "").trim();
    const uid = await findUserId(admin, `s${code}@${STUDENT_DOMAIN}`);
    if (!uid) return fail("이 학번의 계정을 찾을 수 없습니다.");
    const { error } = await admin.auth.admin.updateUserById(uid, { password: DEFAULT_PIN });
    if (error) return fail(error.message);
    return Response.json({ ok: true, password: DEFAULT_PIN });
  }

  if (body.kind === "teacher") {
    if (!body.id || String(body.password || "").length < 8) return fail("8자 이상의 새 비밀번호를 입력해 주세요.");
    const { data: p } = await admin.from("profiles").select("role").eq("id", body.id).maybeSingle();
    if (p?.role !== "teacher") return fail("선생님 계정만 바꿀 수 있습니다.");
    const { error } = await admin.auth.admin.updateUserById(body.id, { password: body.password });
    if (error) return fail(error.message);
    return Response.json({ ok: true });
  }

  return fail("잘못된 요청입니다.");
}

async function findUserId(admin, email) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email === email);
    if (u) return u.id;
    if (data.users.length < 200) return null;
  }
  return null;
}
