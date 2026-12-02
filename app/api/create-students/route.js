import { requireRole, fail } from "../../../lib/serverSupabase";

const DOMAIN = "class.local";
const DEFAULT_PIN = "000000";

// 마스터가 학생 계정을 만듭니다. 학번으로 로그인하고 첫 비밀번호는 000000 입니다.
// body: { classId, students: [{ code: "1101", name: "홍길동" }, ...] }
export async function POST(req) {
  let admin;
  try {
    ({ admin } = await requireRole(req, ["master"]));
  } catch (e) {
    return fail(e.message, 403);
  }

  const { classId, students } = await req.json();
  if (!classId || !Array.isArray(students) || students.length === 0) {
    return fail("학생 목록이 비어 있습니다.");
  }
  if (students.length > 200) {
    return fail("한 번에 200명까지만 등록할 수 있습니다.");
  }

  const { data: klass } = await admin.from("classes").select("id").eq("id", classId).maybeSingle();
  if (!klass) return fail("반을 찾을 수 없습니다.");

  const result = { created: 0, existing: 0, failed: [] };

  for (const s of students) {
    const code = String(s.code || "").trim();
    const name = String(s.name || "").trim() || null;
    if (!/^\d{2,10}$/.test(code)) {
      result.failed.push({ code, why: "학번은 숫자 2~10자리여야 합니다" });
      continue;
    }
    // 반 안의 번호는 학번 끝 두 자리입니다 (1101 → 1번).
    const no = parseInt(code.slice(-2), 10) || 0;

    const email = `s${code}@${DOMAIN}`;
    let uid = null;
    const { data: made, error } = await admin.auth.admin.createUser({
      email,
      password: DEFAULT_PIN,
      email_confirm: true,
    });
    if (made?.user) {
      uid = made.user.id;
      result.created += 1;
    } else if (error && error.message.includes("already")) {
      // 이미 있는 계정이면 비밀번호는 건드리지 않습니다.
      result.existing += 1;
    } else {
      result.failed.push({ code, why: error?.message || "계정을 만들지 못했습니다" });
      continue;
    }

    // 같은 학번이 이미 있으면 그 줄을 고치고, 없으면 새로 넣습니다.
    const { data: same } = await admin.from("students").select("id").eq("student_code", code).maybeSingle();
    const row = { class_id: classId, student_no: no, student_code: code, name, active: true };
    if (uid) row.user_id = uid;

    const { error: we } = same
      ? await admin.from("students").update(row).eq("id", same.id)
      : await admin.from("students").insert(row);
    if (we) {
      result.failed.push({
        code,
        why: we.code === "23505" ? `이 반에 ${no}번이 이미 있습니다` : we.message,
      });
    }
  }

  return Response.json(result);
}
