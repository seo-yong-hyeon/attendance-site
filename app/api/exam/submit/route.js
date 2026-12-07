import { fail } from "../../../../lib/serverSupabase";
import { handler, findSession, MAX_ANSWER, SESSION_GONE } from "../../../../lib/examServer";

// 제출: { token, answers: { 문제id: 코드 } }
// 마감 전까지는 다시 낼 수 있고, 마지막에 낸 답이 남습니다.
export const POST = handler(async (body, admin) => {
  const session = await findSession(admin, body.token);
  if (!session) return fail(SESSION_GONE, 401);

  const { data: exam, error } = await admin.from("exams").select("is_open").eq("id", session.exam_id).maybeSingle();
  if (error) throw error;
  if (!exam) return fail(SESSION_GONE, 401);
  if (!exam.is_open) return fail("마감되어 제출할 수 없습니다.", 403);

  // 이 수행평가의 문제에 대한 답만 받습니다.
  const { data: questions, error: qe } = await admin.from("exam_questions").select("id").eq("exam_id", session.exam_id);
  if (qe) throw qe;
  const raw = body.answers && typeof body.answers === "object" ? body.answers : {};
  const answers = {};
  for (const q of questions) {
    const a = raw[q.id];
    if (typeof a !== "string") continue;
    if (a.length > MAX_ANSWER) return fail("답안이 너무 깁니다. 한 문제에 5만 자까지 낼 수 있습니다.");
    answers[q.id] = a;
  }

  const now = new Date().toISOString();
  const key = { exam_id: session.exam_id, student_no: session.student_no };
  const { data: prev, error: pe } = await admin
    .from("exam_submissions")
    .select("id, submit_count")
    .match(key)
    .maybeSingle();
  if (pe) throw pe;

  const fields = { student_name: session.student_name, answers, session_token: session.token, submitted_at: now };
  const { error: we } = prev
    ? await admin.from("exam_submissions").update({ ...fields, submit_count: prev.submit_count + 1 }).eq("id", prev.id)
    : await admin.from("exam_submissions").insert({ ...key, ...fields });
  if (we) throw we;

  return Response.json({ submittedAt: now, submitCount: prev ? prev.submit_count + 1 : 1 });
});
