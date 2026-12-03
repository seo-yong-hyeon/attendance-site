-- 008: 자동출결(조회·종례, QR 출결) 자료와 기능 삭제
--
-- 화면에서는 이미 없앤 기능입니다. 서버에 남은 표·함수를 지웁니다.
-- ⚠️ 지운 자료는 되돌릴 수 없습니다. 실행 전 backup/attendance-backup-*.json 에 받아 두었습니다.
--
-- 남기는 것: classes(반), students(학생 계정 연결), profiles(역할), owns_class() — 로그인·계정 관리에 계속 씁니다.
-- 여러 번 실행해도 안전합니다.

drop function if exists check_in(uuid);

drop table if exists qr_tokens;
drop table if exists attendance;
drop table if exists sessions;

drop type if exists att_status;
drop type if exists att_reason;
drop type if exists session_kind;

notify pgrst, 'reload schema';
