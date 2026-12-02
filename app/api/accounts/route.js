import { requireRole, fail } from "../../../lib/serverSupabase";

// 마스터 화면에 보여 줄 계정 목록 (선생님·반·학생).
export async function GET(req) {
  let admin;
  try {
    ({ admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const [t, c, s] = await Promise.all([
    admin.from("profiles").select("id, login_id, name, created_at").eq("role", "teacher").order("created_at"),
    admin.from("classes").select("id, name, teacher_id").order("name"),
    admin
      .from("students")
      .select("id, student_code, student_no, name, class_id, user_id")
      .eq("active", true)
      .order("student_code"),
  ]);
  const err = t.error || c.error || s.error;
  if (err) return fail(err.message, 500);

  return Response.json({
    teachers: t.data,
    classes: c.data,
    students: s.data.map((x) => ({ ...x, logged_in: !!x.user_id })),
  });
}
