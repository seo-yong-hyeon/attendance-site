import { requireRole, fail, findUserIdByEmail, studentEmail } from "../../../lib/serverSupabase";

// 마스터가 선생님·학생 계정을 지웁니다. 로그인 계정까지 지우므로 되돌릴 수 없습니다.
//   { kind: "student", id }                      → students 줄과 그 학생의 로그인 계정
//   { kind: "teacher", id, withStudents: bool }  → 선생님 계정, 그 선생님의 반, (반에 학생이 있으면) 학생 계정까지
// 선생님 반에 학생이 있는데 withStudents 가 없으면 409 와 학생 수를 돌려줘서 화면이 한 번 더 묻게 합니다.
export async function POST(req) {
  let admin, user;
  try {
    ({ admin, user } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const body = await req.json();

  if (body.kind === "student") {
    const { data: s } = await admin.from("students").select("id, student_code, user_id").eq("id", body.id).maybeSingle();
    if (!s) return fail("학생을 찾을 수 없습니다.", 404);
    const removed = await deleteStudents(admin, [s]);
    return removed.error ? fail(removed.error, 500) : Response.json({ ok: true });
  }

  if (body.kind === "teacher") {
    if (!body.id) return fail("잘못된 요청입니다.");
    if (body.id === user.id) return fail("자기 계정은 지울 수 없습니다.");
    const { data: p } = await admin.from("profiles").select("role").eq("id", body.id).maybeSingle();
    if (p && p.role !== "teacher") return fail("선생님 계정만 지울 수 있습니다.");

    const { data: classes } = await admin.from("classes").select("id").eq("teacher_id", body.id);
    const classIds = (classes || []).map((c) => c.id);
    const { data: students } = classIds.length
      ? await admin.from("students").select("id, student_code, user_id").in("class_id", classIds)
      : { data: [] };

    if (students.length > 0 && !body.withStudents) {
      return Response.json({ error: "반에 학생이 있습니다.", studentCount: students.length }, { status: 409 });
    }

    const removed = await deleteStudents(admin, students);
    if (removed.error) return fail(removed.error, 500);

    // 선생님 로그인 계정을 지우면 profiles·classes 줄도 함께 지워집니다 (DB 의 on delete cascade).
    const { error } = await admin.auth.admin.deleteUser(body.id);
    if (error) return fail("선생님 계정을 지우지 못했습니다: " + error.message, 500);
    return Response.json({ ok: true, studentsRemoved: students.length });
  }

  return fail("잘못된 요청입니다.");
}

// students 줄을 먼저 지우고(로그인 계정을 가리키고 있어서) 그다음 로그인 계정을 지웁니다.
async function deleteStudents(admin, students) {
  if (students.length === 0) return {};
  const { error } = await admin.from("students").delete().in("id", students.map((s) => s.id));
  if (error) return { error: "학생 정보를 지우지 못했습니다: " + error.message };

  for (const s of students) {
    const uid = s.user_id || (s.student_code ? await findUserIdByEmail(admin, studentEmail(s.student_code)) : null);
    if (!uid) continue; // 한 번도 계정을 만들지 않은 학생
    const { error: ue } = await admin.auth.admin.deleteUser(uid);
    if (ue && !/not found/i.test(ue.message)) return { error: `${s.student_code} 학생 계정을 지우지 못했습니다: ${ue.message}` };
  }
  return {};
}
