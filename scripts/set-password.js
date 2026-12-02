// 관리자(마스터)나 선생님 계정의 비밀번호를 새로 정합니다. 비밀번호를 잊었을 때 씁니다.
//   node scripts/set-password.js            → admin 계정
//   node scripts/set-password.js weed       → 다른 아이디
//   node scripts/set-password.js --check    → 계정이 있는지만 확인 (바꾸지 않음)
// .env.local 의 SUPABASE_SERVICE_ROLE_KEY 를 쓰므로 이 PC 에서만 돌아갑니다.
// 입력한 비밀번호는 화면에 보이지 않고 어디에도 저장되지 않습니다.
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const loginId = args.find((a) => !a.startsWith("--")) || "admin";
const email = loginId.includes("@") ? loginId : `${loginId}@sy.local`;

const env = Object.fromEntries(
  fs
    .readFileSync(path.join(__dirname, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()])
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// 입력하는 글자를 * 로 가립니다.
// readline 은 빠르게 치거나 붙여넣을 때 입력한 줄을 통째로 다시 그려서 글자가 보일 수 있습니다.
// 그래서 키를 한 글자씩 직접 받아, 화면에는 * 만 씁니다.
function askHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    let buf = "";
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          process.stdout.write("\n");
          return resolve(buf);
        }
        if (c === "\u0003") {
          // Ctrl+C
          stdin.setRawMode(false);
          process.stdout.write("\n취소했습니다.\n");
          process.exit(130);
        }
        if (c === "\u007f" || c === "\b") {
          if (buf) {
            buf = buf.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (c < " ") continue; // 방향키 같은 제어 문자는 무시
        buf += c;
        process.stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

async function findUser() {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email === email);
    if (u) return u;
    if (data.users.length < 200) return null;
  }
  return null;
}

(async () => {
  const user = await findUser();
  if (!user) {
    console.log(`'${loginId}' 계정을 찾을 수 없습니다.`);
    process.exitCode = 1;
    return;
  }
  const { data: profile } = await admin.from("profiles").select("role, name").eq("id", user.id).maybeSingle();
  console.log(`계정: ${loginId} (${profile?.role || "역할 없음"}${profile?.name ? ", " + profile.name : ""})`);
  if (checkOnly) return;

  console.log("한/영 키가 '영어' 이고 Caps Lock 이 꺼져 있는지 먼저 확인하세요.");
  const pw = await askHidden("새 비밀번호 (8자 이상): ");
  // 한글 입력 상태로 치면 글자 수는 같아 보여도 전혀 다른 비밀번호가 됩니다.
  if (/[^\x20-\x7e]/.test(pw)) {
    console.log("한글(또는 영어·숫자가 아닌 글자)이 섞여 있습니다. 한/영 키를 눌러 영어로 바꾼 뒤 다시 실행하세요. 바꾸지 않았습니다.");
    process.exitCode = 1;
    return;
  }
  if (pw.length < 8) {
    console.log("8자 이상이어야 합니다. 바꾸지 않았습니다.");
    process.exitCode = 1;
    return;
  }
  const pw2 = await askHidden("한 번 더: ");
  if (pw !== pw2) {
    console.log("두 번 입력한 비밀번호가 다릅니다. 바꾸지 않았습니다.");
    process.exitCode = 1;
    return;
  }

  const { error } = await admin.auth.admin.updateUserById(user.id, { password: pw });
  if (error) {
    console.log("바꾸지 못했습니다: " + error.message);
    process.exitCode = 1;
    return;
  }
  // 사이트 로그인 화면과 같은 방식으로 정말 들어가지는지 확인합니다.
  const login = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { error: le } = await login.auth.signInWithPassword({ email, password: pw });
  console.log(`바꿨습니다 (${describe(pw)}).`);
  console.log(le ? "※ 새 비밀번호로 로그인 확인이 안 됐습니다: " + le.message : "새 비밀번호로 로그인되는 것까지 확인했습니다.");
  console.log(`로그인 탭 → 선생님 → 아이디 ${loginId} 와 새 비밀번호로 들어오세요. 대문자를 넣지 않았는데 "대문자"가 보이면 Caps Lock 을 확인하세요.`);
})();

// 비밀번호를 보여 주지 않고 어떤 글자로 이뤄졌는지만 알려 줍니다. 예: "10자: 소문자 6, 숫자 4"
function describe(pw) {
  const kinds = [
    ["대문자", /[A-Z]/g],
    ["소문자", /[a-z]/g],
    ["숫자", /[0-9]/g],
    ["기호", /[^A-Za-z0-9]/g],
  ]
    .map(([name, re]) => [name, (pw.match(re) || []).length])
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${name} ${n}`);
  return `${pw.length}자: ${kinds.join(", ")}`;
}
