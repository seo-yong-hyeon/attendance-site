import { fail } from "../../../../lib/serverSupabase";
import { handler, normalizeCode } from "../../../../lib/examServer";

// 학생 입장: { code, studentNo, name } → { token }
// 입장 코드가 열려 있는 수행평가와 맞을 때만 입장표를 만들어 줍니다.
export const POST = handler(async (body, admin) => {
  const code = normalizeCode(body.code);
  const studentNo = String(body.studentNo || "").trim();
  const name = String(body.name || "").trim().replace(/\s+/g, " ");

  if (!code) return fail("입장 코드를 넣어 주세요.");
  if (!/^[0-9]{3,10}$/.test(studentNo)) return fail("학번은 숫자로 넣어 주세요. (예: 1101)");
  if (!name || name.length > 20) return fail("이름을 넣어 주세요.");

  const { data: exam, error } = await admin
    .from("exams")
    .select("id, is_open")
    .eq("access_code", code)
    .maybeSingle();
  if (error) throw error;
  // 코드가 틀린 것과 마감된 것을 구분해 알려 주면 코드를 맞혀 보는 데 쓰일 수 있어 같은 말로 답합니다.
  if (!exam || !exam.is_open) return fail("입장 코드가 맞지 않거나 지금은 들어갈 수 없습니다.", 403);

  const { data: session, error: se } = await admin
    .from("exam_sessions")
    .insert({ exam_id: exam.id, student_no: studentNo, student_name: name })
    .select("token")
    .single();
  if (se) throw se;

  return Response.json({ token: session.token });
});
