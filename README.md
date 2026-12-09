# comedu

학교 수업용 사이트: 로그인, 실습 코딩, 반편성, 화면 모니터, 공유 메모. Next.js + Supabase.

## 로그인과 계정

첫 화면(로그인 탭)에서 학생은 학번, 선생님·관리자는 아이디로 로그인합니다.
예전 자동출결(조회·종례, QR 출결) 기능은 없앴습니다. 서버의 출결 표는 `supabase/migrations/008_remove_attendance.sql` 로 지웁니다 (지우기 전 자료는 `backup/` 에 받아 둠, git 에는 올리지 않음).

| 역할 | 로그인 | 로그인한 뒤 |
|---|---|---|
| 관리자 | 선생님 탭, 아이디 `admin` | 선생님·학생 계정 만들기·지우기, 반 이름 바꾸기, 비밀번호 초기화 |
| 선생님 | 선생님 탭, 관리자가 만든 아이디 | 내 정보, 비밀번호 변경, 공유 메모 쓰기 |
| 학생 | 학생 탭, 학번 (첫 비밀번호 000000) | 내 정보, 비밀번호 변경 |

- 학생 계정은 관리자 화면의 "학생 추가" 에 `1101 홍길동` 처럼 한 줄에 한 명씩 붙여넣어 만듭니다
- 선생님을 추가하면 그 선생님의 반이 함께 만들어지고, 학생은 그 반 중 하나에 넣습니다
- 계정 생성·삭제·비밀번호 초기화는 서버(API Route)에서 secret 키로만 합니다 (`app/api/*`)
- 선생님을 지울 때 그 반에 학생이 있으면 한 번 더 묻고, 확인하면 학생 계정까지 함께 지웁니다
- 선생님 아이디는 영문 소문자로 시작하는 영문 소문자·숫자·`. _ -` 3~20자입니다
- 관리자나 선생님 비밀번호를 잊으면 이 PC 에서 `node scripts/set-password.js [아이디]`

## 처음 설치

1. Supabase SQL Editor 에서 `supabase/setup_all.sql` 을 실행합니다
2. Authentication → Providers → Email 에서 **Confirm email 을 끕니다** (학생 계정은 실제 메일 주소가 아닙니다)
3. Vercel 프로젝트 Settings → Environment Variables 에 `.env.local` 의 세 줄을 등록합니다
4. 실행: `setup.bat` 한 번 → 이후 `start.bat`. 배포: `git-push.bat`

## 구조

```
app/page.jsx              로그인 후 역할에 따라 관리자 화면 / 내 정보 화면
components/AuthGate       학생(학번) / 선생님(아이디) 로그인
components/MasterApp      관리자: 선생님·학생 계정 관리
components/AccountHome    선생님·학생: 내 정보, 비밀번호 변경, 바로가기
lib/db.js                 모든 조회·저장
```

## 반편성

로그인 없이 누구나 쓸 수 있는 `/tools` 페이지의 탭입니다 (파이썬 실행 탭과 같은 곳).
전교생 명단을 엑셀로 올리면
성별과 점수를 고르게 나눠 반을 배정합니다.

- 같은 반이 되면 안 되는 학생을 조로 묶어 제약을 걸 수 있습니다
- 학생을 눌러 두 명을 고르면 서로 자리가 바뀝니다
- 오른쪽 드롭다운으로 다른 반에 바로 옮길 수 있습니다
- 되돌리기, 엑셀 내보내기 지원

이 탭의 자료는 **서버로 보내지 않고 브라우저에만 저장**됩니다.
전교생 이름과 생년월일이 모이는 작업이라 일부러 이렇게 했습니다.
다른 컴퓨터에서는 보이지 않고, 브라우저 자료를 지우면 함께 사라집니다.

## 화면 모니터

`/monitor` 페이지에서 컴퓨터실 학생 PC 화면을 보고 제어합니다.
학생 PC 쪽 프로그램은 별도 폴더 `class-monitor` 에 있고, 설치 방법도 그 폴더의 README 에 있습니다.

- 같은 Supabase 프로젝트의 실시간 채널로 연결 요청만 주고받고, 화면은 컴퓨터실 안에서 직접 전송합니다 (DB 테이블 추가 없음)
- 교실 목록과 교사 서명 키는 브라우저에만 저장됩니다

```
components/monitor/MonitorApp.jsx  화면
components/monitor/classroom.js    실시간 채널 + WebRTC 연결 관리
components/monitor/crypto.js       교실 키, 연결 코드, 연결 요청 서명
```

## 공유 메모

`/notes` 탭. 선생님이 쓴 코드·메모를 학생이 로그인 없이 보고 복사합니다.

- 선생님(자동출결 탭에서 로그인한 계정)만 만들고 고치고 지웁니다. 쓰는 대로 자동 저장됩니다
- 학생 화면은 새로고침 없이 바로 바뀝니다 (Supabase Realtime)
- 메모마다 파일을 첨부할 수 있습니다 (파일당 20MB, Storage 의 공개 버킷 `note-files`). 누구나 내려받을 수 있으니 개인정보가 든 파일은 올리지 않습니다
- 처음 한 번 Supabase SQL Editor 에서 `supabase/migrations/006_shared_notes.sql`, `007_note_files.sql` 을 순서대로 실행해야 합니다

```
components/notes/NotesApp.jsx  화면 (메모 + 첨부 파일)
lib/db.js                      listNotes / createNote / updateNote / deleteNote / amIStaff
                               listNoteFiles / uploadNoteFile / deleteNoteFile / noteFileUrl
```

## 수행평가

`/exam` 탭(학생)과 `/exam/manage`(선생님). 코드 작성(Python·C) 문제를 내고 학생 제출을 받습니다.

- 선생님: 로그인한 뒤 `/exam/manage` 에서 수행평가를 만들고 문제(설명 + 처음 코드)를 씁니다. 쓰는 대로 자동 저장
- **입장 코드**: "열기"를 누르면 6자리 코드가 생깁니다 (직접 정해도 됨). 학생은 로그인 없이 이 코드 + 학번 + 이름으로 들어옵니다
- 코드를 바꾸면 **새로 들어오는 학생만** 막히고, 이미 들어온 학생은 계속 풀고 낼 수 있습니다. "모두 내보내기"를 누르면 들어온 학생도 처음으로 돌아갑니다
- "마감하기"를 누르면 아무도 들어오거나 제출하지 못합니다. 다시 열 수 있습니다
- 학생은 마감 전까지 다시 낼 수 있고 마지막 답이 남습니다. 쓰던 답은 그 브라우저에 저장돼 새로고침해도 남습니다
- 제출 확인: 새 제출이 바로 나타나고, 점수·메모를 적고 엑셀로 받을 수 있습니다. 같은 학번으로 여러 번 들어오거나 이름을 다르게 넣으면 ⚠ 로 알려 줍니다 (로그인이 없어 남의 학번으로 낼 수는 있으므로 이것으로 확인)
- 선생님은 자기가 만든 수행평가만 봅니다 (관리자는 전부)
- 학생 쪽은 표를 직접 읽지 못하고 서버(`app/api/exam/*`)가 코드와 입장표를 확인한 뒤 대신 처리합니다
- 처음 한 번 Supabase SQL Editor 에서 `supabase/migrations/009_exams.sql` 을 실행해야 합니다

```
components/exam/ExamApp.jsx      학생: 입장 → 풀기 → 제출
components/exam/ExamManager.jsx  선생님: 수행평가·문제·입장 코드
components/exam/Submissions.jsx  선생님: 제출 확인·점수·엑셀
components/exam/CodeArea.jsx     코드 칸 (Tab 들여쓰기, Enter 자동 들여쓰기)
lib/exams.js                     선생님 쪽 조회·저장, 학생 API 호출
lib/examServer.js                학생 API 공통 처리 (서버 전용)
```

## 실습 코딩 잠금

수행평가 시간에 일반 실습 코딩(`/coding`)을 막는 스위치입니다. 관리자로 로그인하면 첫 화면 "실습 코딩 잠금" 카드에서 켜고 끕니다.

- 켜면 학생(로그인 안 한 사람 포함)은 실습 코딩을 쓸 수 없고 잠금 안내만 봅니다. 끄면 바로 다시 쓸 수 있습니다
- 화면만 숨기는 게 아니라 서버(`middleware.js`)가 실습 코딩 파일(`/playground/index.html`)을 내어 주지 않으므로, 주소를 직접 쳐도 막힙니다
- 이미 실습 코딩을 열어 둔 학생도 다음 "실행" 때 서버에 물어보고 막힙니다
- 선생님·관리자는 잠긴 동안에도 씁니다 (로그인한 채로 `/coding` 에 들어오면 서버가 6시간짜리 통행증 쿠키를 줌)
- 수행평가(`/exam`) 화면 아래의 실행 결과 창은 잠금과 상관없이 동작합니다
- 잠금 상태는 DB 의 `site_settings` 표에 저장돼 새로고침·다른 기기에서도 유지됩니다
- 처음 한 번 Supabase SQL Editor 에서 `supabase/migrations/010_coding_lock.sql` 을 실행해야 합니다 (실행 전에는 스위치를 켜면 안내 오류가 나고, 잠기지 않은 상태로 동작)
- 바탕화면용 독립 프로그램(같은 `index.html` 을 PC 에 따로 둔 것)은 서버가 없어 막을 수 없습니다

```
middleware.js                   잠긴 동안 실습 코딩 파일을 막음
app/api/coding-lock/route.js    잠금 상태 조회 / 켜고 끄기(관리자) / 선생님 통행증
lib/codingLock.js               DB 읽기, 통행증 서명 (서버 전용)
components/MasterApp.jsx        관리자 화면 스위치 (CodingLock)
components/CodingFrame.jsx      학생에게 잠금 안내
```

## 반편성 PDF 글꼴

`public/placement/nuclass_font.js` 는 Noto Sans KR 보통·굵게를 한글 완성형·영문·기호만 남겨 줄인 파일입니다 (22MB → 6.7MB).
글자를 더 넣어야 하면 `scripts/shrink_font.py` 의 UNICODES 를 고쳐 원본 글꼴 파일에서 다시 만듭니다 (fonttools 필요).

## 사이트 아이콘·미리보기

`app/icon.jsx`, `app/apple-icon.jsx`, `app/opengraph-image.jsx` 가 빌드할 때 그림을 만듭니다. 모양은 `lib/brandMark.jsx`.

## 게임

`/games` 탭. 게임 목록은 `components/games/games.js` 에 한 줄씩 추가합니다.

- **코딩 타자연습** (`/games/typing`): Python·C, 기호 연습 / 한 줄 코드 / 코드 한 편 / 60초 도전
  - 문제는 `components/games/typing/content.js` (치는 글자는 영어만, 들여쓰기는 공백 4칸)
  - 틀린 글자는 맞게 칠 때까지 넘어가지 않고, Enter 를 치면 다음 줄 들여쓰기는 자동
  - 한글 입력 상태로 치면 한/영 키 안내를 띄움
  - 기호 연습은 단계별(괄호 → 끝맺음 → 계산 → 비교·논리 → 특수 → 코드 조각) 자리 연습: 한 글자씩 크게, 화면 키보드에 다음 키·Shift·손가락 표시 (`Keyboard.jsx`, `SymbolDrill.jsx`)
  - 개인 최고 기록과 단계 통과는 이 브라우저에만 저장 (정확도 90% 이상일 때만)

## 오늘의 급식·시간표

로그인 화면 아래. 학교를 고르면(기본: 세연중학교) 그날 급식과 학년·반 시간표를 보여 줍니다. 고른 학교·학년·반은 브라우저에 기억합니다.

- 자료는 교육청 NEIS 교육정보 개방 포털(open.neis.go.kr)에서 `/api/neis` 를 거쳐 가져옵니다 (1시간 캐시)
- **인증키 `NEIS_API_KEY`** 가 없으면 NEIS 가 한 번에 5건만 줘서 시간표·반 목록이 잘립니다.
  open.neis.go.kr 에서 무료로 발급받아 `.env.local` 과 Vercel Environment Variables 에 넣으세요

