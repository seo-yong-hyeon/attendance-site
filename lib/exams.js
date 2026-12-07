// 수행평가 — 선생님 화면에서 쓰는 조회·저장 (009_exams.sql 의 RLS 로 자기 평가만 보입니다).
// 학생 쪽은 서버 API(app/api/exam/*)를 거치므로 여기의 studentApi 만 씁니다.
import { supabase } from "./supabaseClient";

function check({ data, error }) {
  if (error) throw error;
  return data;
}

const EXAM_COLS = "id, title, description, access_code, is_open, created_at";
const QUESTION_COLS = "id, exam_id, position, prompt, language, starter_code";
const SUBMISSION_COLS = "id, exam_id, student_no, student_name, answers, session_token, submit_count, submitted_at, score, teacher_note";

export const LANGUAGES = { python: "Python", c: "C" };

// 헷갈리는 글자(0·O, 1·I·L)를 뺀 6자리 입장 코드
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function randomCode(len = 6) {
  const buf = crypto.getRandomValues(new Uint32Array(len));
  return Array.from(buf, (n) => CODE_CHARS[n % CODE_CHARS.length]).join("");
}
export const normalizeCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export async function listExams() {
  return check(await supabase.from("exams").select(EXAM_COLS).order("created_at", { ascending: false }));
}

export async function createExam() {
  return check(await supabase.from("exams").insert({}).select(EXAM_COLS).single());
}

export async function updateExam(id, fields) {
  return check(
    await supabase
      .from("exams")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select(EXAM_COLS)
      .single()
  );
}

export async function deleteExam(id) {
  check(await supabase.from("exams").delete().eq("id", id));
}

export async function listQuestions(examId) {
  return check(
    await supabase
      .from("exam_questions")
      .select(QUESTION_COLS)
      .eq("exam_id", examId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
  );
}

export async function createQuestion(examId, position, language = "python") {
  return check(
    await supabase.from("exam_questions").insert({ exam_id: examId, position, language }).select(QUESTION_COLS).single()
  );
}

export async function updateQuestion(id, fields) {
  check(await supabase.from("exam_questions").update(fields).eq("id", id));
}

export async function deleteQuestion(id) {
  check(await supabase.from("exam_questions").delete().eq("id", id));
}

export async function listSubmissions(examId) {
  return check(
    await supabase.from("exam_submissions").select(SUBMISSION_COLS).eq("exam_id", examId).order("student_no", { ascending: true })
  );
}

export async function gradeSubmission(id, fields) {
  check(await supabase.from("exam_submissions").update(fields).eq("id", id));
}

export async function deleteSubmission(id) {
  check(await supabase.from("exam_submissions").delete().eq("id", id));
}

export async function listSessions(examId) {
  return check(
    await supabase
      .from("exam_sessions")
      .select("token, exam_id, student_no, student_name, created_at")
      .eq("exam_id", examId)
      .order("created_at", { ascending: true })
  );
}

// 들어와 있는 학생을 모두 내보냅니다. 다시 풀려면 (지금의) 입장 코드를 새로 넣어야 합니다.
export async function kickAll(examId) {
  check(await supabase.from("exam_sessions").delete().eq("exam_id", examId));
}

// 009_exams.sql 을 아직 실행하지 않아 표가 없을 때
export const isMissingTable = (e) =>
  e?.code === "42P01" || e?.code === "PGRST205" || /exams.*(does not exist|schema cache)/.test(e?.message || "");

// ── 학생 쪽 ─────────────────────────────────────
async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || "요청에 실패했습니다.");
    err.status = res.status;
    throw err;
  }
  return json;
}

export const studentApi = {
  enter: (code, studentNo, name) => post("/api/exam/enter", { code, studentNo, name }),
  load: (token) => post("/api/exam/load", { token }),
  submit: (token, answers) => post("/api/exam/submit", { token, answers }),
};
