-- 007: 공유 메모 첨부 파일
--
-- 파일은 Storage 의 note-files 버킷(공개, 파일당 20MB)에 두고,
-- 어느 메모의 어떤 파일인지는 note_files 표에 적습니다.
-- 누구나 내려받을 수 있고, 선생님·마스터만 올리고 지웁니다 (006 의 is_staff 사용).
-- 006_shared_notes.sql 을 먼저 실행해야 합니다. 여러 번 실행해도 안전합니다.

-- 1. 파일 목록 표
create table if not exists note_files (
  id          uuid primary key default gen_random_uuid(),
  note_id     uuid not null references shared_notes(id) on delete cascade,
  name        text not null check (char_length(name) <= 200),   -- 원래 파일 이름 (한글 가능)
  path        text not null unique,                              -- 버킷 안 위치 (영문·숫자만)
  size        bigint not null,
  created_at  timestamptz not null default now()
);

create index if not exists note_files_note_idx on note_files (note_id, created_at);

alter table note_files enable row level security;

drop policy if exists "anyone reads note files" on note_files;
drop policy if exists "staff writes note files" on note_files;

create policy "anyone reads note files" on note_files
  for select using (true);

create policy "staff writes note files" on note_files
  for all using (is_staff()) with check (is_staff());

do $$ begin
  alter publication supabase_realtime add table note_files;
exception when duplicate_object then null; end $$;

-- 2. 파일 저장 공간
insert into storage.buckets (id, name, public, file_size_limit)
values ('note-files', 'note-files', true, 20971520)
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit;

drop policy if exists "anyone reads note-files bucket" on storage.objects;
drop policy if exists "staff uploads to note-files" on storage.objects;
drop policy if exists "staff deletes from note-files" on storage.objects;

create policy "anyone reads note-files bucket" on storage.objects
  for select using (bucket_id = 'note-files');

create policy "staff uploads to note-files" on storage.objects
  for insert with check (bucket_id = 'note-files' and public.is_staff());

create policy "staff deletes from note-files" on storage.objects
  for delete using (bucket_id = 'note-files' and public.is_staff());

notify pgrst, 'reload schema';
