-- 006: 공유 메모
--
-- 누구나(로그인 없이) 읽을 수 있고, 선생님·마스터만 만들고 고치고 지웁니다.
-- 선생님이 고치면 학생 화면에 바로 반영되도록 실시간(Realtime)에 등록합니다.
-- 여러 번 실행해도 안전합니다.

create table if not exists shared_notes (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '새 메모' check (char_length(title) <= 100),
  content     text not null default '' check (char_length(content) <= 200000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) on delete set null
);

alter table shared_notes enable row level security;

-- 선생님인지: profiles 에 선생님·마스터로 있거나, 반을 가진 예전 선생님 계정
create or replace function is_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('master', 'teacher'))
      or exists (select 1 from classes where teacher_id = auth.uid());
$$;

grant execute on function is_staff() to anon, authenticated;

drop policy if exists "anyone reads notes" on shared_notes;
drop policy if exists "staff writes notes" on shared_notes;

create policy "anyone reads notes" on shared_notes
  for select using (true);

create policy "staff writes notes" on shared_notes
  for all using (is_staff()) with check (is_staff());

-- 실시간 반영
do $$ begin
  alter publication supabase_realtime add table shared_notes;
exception when duplicate_object then null; end $$;

-- 사이트가 새 표를 바로 알아보도록 API 의 표 목록을 새로 읽게 합니다.
notify pgrst, 'reload schema';
