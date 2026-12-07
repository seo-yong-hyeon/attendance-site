-- 009: 수행평가 (코드 작성 문제)
--
-- 선생님이 수행평가와 문제를 만들고 입장 코드를 정합니다.
-- 학생은 로그인 없이 입장 코드 + 학번 + 이름으로 들어와 코드를 써서 제출합니다.
--
-- 학생 쪽은 브라우저에서 이 표들을 직접 읽거나 쓰지 못합니다.
-- 입장·문제 보기·제출은 모두 서버(API Route, app/api/exam/*)가 secret 키로 대신 하고,
-- 그때 입장 코드와 입장표(exam_sessions.token)를 확인합니다.
-- 선생님은 자기가 만든 수행평가만 보고 고칩니다 (관리자는 전부).
--
-- 입장 코드를 바꾸면 새로 들어오는 학생만 막히고, 이미 들어온 학생은 입장표로 계속 풉니다.
-- 마감(is_open = false)하면 아무도 들어오거나 제출하지 못합니다.
-- 여러 번 실행해도 안전합니다.

create table if not exists exams (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default '새 수행평가' check (char_length(title) <= 100),
  description  text not null default '' check (char_length(description) <= 5000),
  access_code  text unique check (access_code ~ '^[A-Z0-9]{4,12}$'),
  is_open      boolean not null default false,
  created_by   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists exam_questions (
  id            uuid primary key default gen_random_uuid(),
  exam_id       uuid not null references exams(id) on delete cascade,
  position      int not null default 0,
  prompt        text not null default '' check (char_length(prompt) <= 20000),
  language      text not null default 'python' check (language in ('python', 'c')),
  starter_code  text not null default '' check (char_length(starter_code) <= 50000),
  created_at    timestamptz not null default now()
);
create index if not exists exam_questions_exam on exam_questions(exam_id, position);

-- 입장표: 학생이 입장 코드를 맞게 넣으면 하나 만들어 줍니다.
create table if not exists exam_sessions (
  token         uuid primary key default gen_random_uuid(),
  exam_id       uuid not null references exams(id) on delete cascade,
  student_no    text not null check (student_no ~ '^[0-9]{3,10}$'),
  student_name  text not null check (char_length(student_name) between 1 and 20),
  created_at    timestamptz not null default now()
);
create index if not exists exam_sessions_exam on exam_sessions(exam_id);

-- 제출: 학생(학번)마다 한 줄. 다시 내면 덮어쓰고 submit_count 가 늘어납니다.
create table if not exists exam_submissions (
  id             uuid primary key default gen_random_uuid(),
  exam_id        uuid not null references exams(id) on delete cascade,
  student_no     text not null,
  student_name   text not null,
  answers        jsonb not null default '{}'::jsonb,
  session_token  uuid,
  submit_count   int not null default 1,
  submitted_at   timestamptz not null default now(),
  score          numeric check (score is null or (score >= 0 and score <= 1000)),
  teacher_note   text not null default '' check (char_length(teacher_note) <= 2000),
  unique (exam_id, student_no)
);

alter table exams enable row level security;
alter table exam_questions enable row level security;
alter table exam_sessions enable row level security;
alter table exam_submissions enable row level security;

-- 이 수행평가를 내가 만들었는지 (관리자는 전부)
create or replace function owns_exam(p_exam uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from exams where id = p_exam and (created_by = auth.uid() or is_master())
  );
$$;

grant execute on function owns_exam(uuid) to authenticated;

drop policy if exists "staff manages own exams" on exams;
drop policy if exists "owner manages questions" on exam_questions;
drop policy if exists "owner reads sessions" on exam_sessions;
drop policy if exists "owner deletes sessions" on exam_sessions;
drop policy if exists "owner reads submissions" on exam_submissions;
drop policy if exists "owner grades submissions" on exam_submissions;
drop policy if exists "owner deletes submissions" on exam_submissions;

create policy "staff manages own exams" on exams
  for all
  using (created_by = auth.uid() or is_master())
  with check (is_staff() and (created_by = auth.uid() or is_master()));

create policy "owner manages questions" on exam_questions
  for all using (owns_exam(exam_id)) with check (owns_exam(exam_id));

create policy "owner reads sessions" on exam_sessions
  for select using (owns_exam(exam_id));
create policy "owner deletes sessions" on exam_sessions
  for delete using (owns_exam(exam_id));

create policy "owner reads submissions" on exam_submissions
  for select using (owns_exam(exam_id));
create policy "owner grades submissions" on exam_submissions
  for update using (owns_exam(exam_id)) with check (owns_exam(exam_id));
create policy "owner deletes submissions" on exam_submissions
  for delete using (owns_exam(exam_id));

-- 제출·입장이 선생님 화면에 바로 보이도록 실시간(Realtime)에 등록합니다.
do $$ begin
  alter publication supabase_realtime add table exam_submissions;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table exam_sessions;
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
