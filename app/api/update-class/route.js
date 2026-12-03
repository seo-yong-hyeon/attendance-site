import { requireRole, fail } from "../../../lib/serverSupabase";

// 마스터가 반 이름을 바꿉니다. { id, name }
export async function POST(req) {
  let admin;
  try {
    ({ admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const { id, name } = await req.json();
  const clean = String(name || "").trim();
  if (!id || !clean) return fail("반 이름을 입력해 주세요.");
  if (clean.length > 30) return fail("반 이름은 30자까지 쓸 수 있습니다.");

  const { data, error } = await admin.from("classes").update({ name: clean }).eq("id", id).select("id").maybeSingle();
  if (error) return fail(error.message, 500);
  if (!data) return fail("반을 찾을 수 없습니다.", 404);
  return Response.json({ ok: true });
}
