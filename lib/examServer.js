// 수행평가 학생 쪽 서버 처리 (app/api/exam/*). 브라우저 코드에서 import 하지 마세요.
import { adminClient, fail } from "./serverSupabase";

export const MAX_ANSWER = 50000;

// 입장 코드는 대문자·숫자만 씁니다. 학생이 소문자나 띄어쓰기를 섞어 넣어도 받아 줍니다.
export const normalizeCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

// 학생에게 보여 줄 수행평가 내용 (선생님만 알 정보는 빼고)
export async function loadForStudent(admin, examId) {
  // 평가 정보와 문제는 서로 기다릴 필요가 없어서 동시에 가져옵니다.
  const [{ data: exam, error }, { data: questions, error: qe }] = await Promise.all([
    admin.from("exams").select("id, title, description, is_open").eq("id", examId).maybeSingle(),
    admin
      .from("exam_questions")
      .select("id, position, prompt, language, starter_code")
      .eq("exam_id", examId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);
  if (error) throw error;
  if (!exam) return null;
  if (qe) throw qe;

  return { exam, questions };
}

// 입장표로 학생을 찾습니다. 없으면(선생님이 내보냈거나 평가를 지웠으면) null.
export async function findSession(admin, token) {
  if (!/^[0-9a-f-]{36}$/i.test(String(token || ""))) return null;
  const { data, error } = await admin
    .from("exam_sessions")
    .select("token, exam_id, student_no, student_name")
    .eq("token", token)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function mySubmission(admin, session) {
  const { data, error } = await admin
    .from("exam_submissions")
    .select("answers, submitted_at, submit_count")
    .eq("exam_id", session.exam_id)
    .eq("student_no", session.student_no)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// 요청 본문을 읽고, 서버 오류는 학생에게 자세히 보이지 않게 감쌉니다.
export function handler(fn) {
  return async (req) => {
    let body;
    try {
      body = await req.json();
    } catch {
      return fail("요청 형식이 올바르지 않습니다.");
    }
    try {
      return await fn(body, adminClient());
    } catch (e) {
      console.error("[exam]", e);
      return fail("서버에서 처리하지 못했습니다. 잠시 뒤 다시 해 주세요.", 500);
    }
  };
}

export const SESSION_GONE = "입장 정보가 없어졌습니다. 입장 코드를 다시 넣어 주세요.";
