import { fail } from "../../../../lib/serverSupabase";
import { handler, findSession, loadForStudent, mySubmission, SESSION_GONE } from "../../../../lib/examServer";

// 입장한 학생이 문제와 자기가 낸 답을 받아 갑니다: { token }
export const POST = handler(async (body, admin) => {
  const session = await findSession(admin, body.token);
  if (!session) return fail(SESSION_GONE, 401);

  // 문제와 내가 낸 답을 동시에 가져옵니다.
  const [data, submission] = await Promise.all([loadForStudent(admin, session.exam_id), mySubmission(admin, session)]);
  if (!data) return fail(SESSION_GONE, 401);

  return Response.json({
    ...data,
    me: { studentNo: session.student_no, name: session.student_name },
    submission,
  });
});
