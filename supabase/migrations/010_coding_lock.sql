-- 010: 실습 코딩 잠금 (수행평가 시간에 일반 실습 코딩 페이지를 막기)
--
-- 사이트 전체에 하나뿐인 설정을 key 별로 한 줄씩 담는 표입니다.
-- 지금은 'coding_lock' 한 줄만 씁니다: value = {"locked": true/false}
--
-- 누구나 읽을 수 있습니다 (잠겨 있는지 알려 주려고). 쓰기 정책은 일부러 만들지 않아서
-- 브라우저에서는 고칠 수 없고, 서버(app/api/coding-lock)가 secret 키로 관리자 확인 뒤에만 바꿉니다.
-- 여러 번 실행해도 안전합니다.

create table if not exists site_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) on delete set null
);

alter table site_settings enable row level security;

drop policy if exists "anyone reads site settings" on site_settings;
create policy "anyone reads site settings" on site_settings
  for select using (true);

grant select on site_settings to anon, authenticated;

insert into site_settings (key, value)
values ('coding_lock', '{"locked": false}'::jsonb)
on conflict (key) do nothing;

-- 사이트가 새 표를 바로 알아보도록 API 의 표 목록을 새로 읽게 합니다.
notify pgrst, 'reload schema';
