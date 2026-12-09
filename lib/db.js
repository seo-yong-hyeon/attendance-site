import { supabase } from "./supabaseClient";

function check({ data, error }) {
  if (error) throw error;
  return data;
}

// ── 학생 로그인 (학번 + 비밀번호) ───────────────
// Supabase 가 비밀번호 6자 이상을 요구하므로 초기값도 6자리입니다.
export const DEFAULT_PIN = "000000";
export const MIN_PIN = 6;
export const STUDENT_DOMAIN = "class.local";

export const studentEmail = (code) => `s${code}@${STUDENT_DOMAIN}`;

// ── 선생님 로그인 ───────────────────────────────
// 아이디만 입력하면 뒤에 도메인을 붙여 씁니다.
// 예전에 이메일로 만든 계정도 그대로 쓸 수 있게, @ 가 있으면 그대로 둡니다.
export const TEACHER_DOMAIN = "sy.local";
export const teacherEmail = (id) =>
  id.includes("@") ? id.trim() : `${id.trim()}@${TEACHER_DOMAIN}`;

// ── 서버 API 호출 (마스터의 계정 관리) ──────────
// body 가 없으면 GET 으로 보냅니다.
async function callApi(path, body) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token || ""}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || "요청에 실패했습니다.");
    Object.assign(err, json); // studentCount 같은 추가 정보도 함께 넘깁니다
    throw err;
  }
  return json;
}

export const createTeacher = (payload) => callApi("/api/create-teacher", payload);
export const createStudents = (classId, students) =>
  callApi("/api/create-students", { classId, students });
export const listAccounts = () => callApi("/api/accounts");
export const resetStudentPassword = (code) => callApi("/api/reset-password", { kind: "student", code });
export const resetTeacherPassword = (id, password) =>
  callApi("/api/reset-password", { kind: "teacher", id, password });
export const renameClass = (id, name) => callApi("/api/update-class", { id, name });
export const deleteStudentAccount = (id) => callApi("/api/delete-account", { kind: "student", id });

// ── 실습 코딩 잠금 (010_coding_lock.sql) ────────
// { locked, allowed, message }. 선생님·관리자면 잠겨 있어도 allowed 이고, 서버가 통행증 쿠키를 줍니다.
export const getCodingLock = () => callApi("/api/coding-lock?session=1");
// 관리자만
export const setCodingLock = (locked) => callApi("/api/coding-lock", { locked });

// 반에 학생이 있으면 { needConfirm: true, studentCount } 를 돌려줍니다. 그때 withStudents 를 켜서 다시 부르면 함께 지웁니다.
export async function deleteTeacherAccount(id, withStudents = false) {
  try {
    return await callApi("/api/delete-account", { kind: "teacher", id, withStudents });
  } catch (e) {
    if (e.studentCount) return { needConfirm: true, studentCount: e.studentCount };
    throw e;
  }
}

// ── 역할 ────────────────────────────────────────
// userId 를 넘기면 로그인 정보를 서버에 다시 묻지 않습니다 (한 번 덜 기다림).
export async function getMyProfile(userId) {
  if (!userId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id;
  }
  if (!userId) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id, role, login_id, name")
    .eq("id", userId)
    .maybeSingle();
  return data || null;
}

export async function studentExists(code) {
  const { data, error } = await supabase.rpc("student_exists", { p_code: code });
  if (error) throw error;
  return data === true;
}

export async function claimStudentByCode(code) {
  const { error } = await supabase.rpc("claim_student_by_code", { p_code: code });
  if (error) throw error;
}

export async function changePin(pin) {
  const { error } = await supabase.auth.updateUser({ password: pin });
  if (error) throw error;
}

// ── 로그인한 학생 정보 ──────────────────────────
export async function getMyStudent() {
  const rows = check(
    await supabase
      .from("students")
      .select("id, student_no, student_code, name, class_id, classes(name)")
      .limit(1)
  );
  return rows[0] || null;
}

// ── 공유 메모 ────────────────────────────────────
// 누구나 읽고, 선생님만 씁니다 (006_shared_notes.sql 의 RLS).

export async function listNotes() {
  return check(
    await supabase
      .from("shared_notes")
      .select("id, title, content, updated_at")
      .order("created_at", { ascending: true })
  );
}

export async function createNote(title = "새 메모") {
  return check(await supabase.from("shared_notes").insert({ title }).select("id, title, content, updated_at").single());
}

export async function updateNote(id, fields) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return check(
    await supabase
      .from("shared_notes")
      .update({ ...fields, updated_at: new Date().toISOString(), updated_by: user?.id })
      .eq("id", id)
      .select("id, title, content, updated_at")
      .single()
  );
}

export async function deleteNote(id) {
  // 표의 파일 목록은 메모와 함께 지워지지만 저장 공간의 실제 파일은 따로 지워야 합니다.
  const files = check(await supabase.from("note_files").select("path").eq("note_id", id));
  if (files.length) await supabase.storage.from(NOTE_BUCKET).remove(files.map((f) => f.path));
  check(await supabase.from("shared_notes").delete().eq("id", id));
}

// ── 공유 메모 첨부 파일 (007_note_files.sql) ─────────

const NOTE_BUCKET = "note-files";
export const NOTE_FILE_MAX = 20 * 1024 * 1024;

export async function listNoteFiles() {
  return check(
    await supabase.from("note_files").select("id, note_id, name, path, size, created_at").order("created_at", { ascending: true })
  );
}

export async function uploadNoteFile(noteId, file) {
  if (file.size > NOTE_FILE_MAX) throw new Error(`20MB 보다 큰 파일은 올릴 수 없습니다 (${file.name})`);
  // 저장 공간 안의 이름은 영문·숫자만 쓸 수 있어서, 원래 이름은 표에 따로 적어 둡니다.
  const ext = (file.name.match(/\.[A-Za-z0-9]{1,10}$/) || [""])[0].toLowerCase();
  const path = `${noteId}/${crypto.randomUUID()}${ext}`;
  check(await supabase.storage.from(NOTE_BUCKET).upload(path, file, { contentType: file.type || undefined }));
  try {
    return check(
      await supabase
        .from("note_files")
        .insert({ note_id: noteId, name: file.name, path, size: file.size })
        .select("id, note_id, name, path, size, created_at")
        .single()
    );
  } catch (e) {
    await supabase.storage.from(NOTE_BUCKET).remove([path]);
    throw e;
  }
}

export async function deleteNoteFile(file) {
  check(await supabase.storage.from(NOTE_BUCKET).remove([file.path]));
  check(await supabase.from("note_files").delete().eq("id", file.id));
}

// 누르면 원래 파일 이름으로 내려받는 주소
export function noteFileUrl(file) {
  return supabase.storage.from(NOTE_BUCKET).getPublicUrl(file.path, { download: file.name }).data.publicUrl;
}

export async function amIStaff() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return false;
  const { data, error } = await supabase.rpc("is_staff");
  return !error && data === true;
}
