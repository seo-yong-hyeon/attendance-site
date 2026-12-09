// 화면을 바로 띄우기 위한 작은 저장소: 지난번에 받은 자료를 먼저 보여 주고, 뒤에서 새로 받아 바꿉니다.
//   - memory: 이 탭을 닫기 전까지만 (사이트 안에서 탭을 오갈 때). 학생 명단처럼 남기면 안 되는 자료는 여기만
//   - local : 브라우저에 남김 (다음에 사이트를 열 때도). 누구나 봐도 되는 자료나 본인 정보만
// 브라우저 저장소를 못 쓰는 경우(사생활 보호 모드 등)에는 조용히 건너뜁니다.

const PREFIX = "comedu:cache:";
const memory = new Map();

export function readCache(key, { local = false } = {}) {
  if (memory.has(key)) return memory.get(key);
  if (!local) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return undefined;
    const value = JSON.parse(raw);
    memory.set(key, value);
    return value;
  } catch {
    return undefined;
  }
}

export function writeCache(key, value, { local = false } = {}) {
  memory.set(key, value);
  if (!local) return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {}
}

// 로그아웃할 때 로그인한 사람의 자료를 모두 지웁니다 (공유 메모처럼 누구나 보는 자료는 남김).
export function clearUserCache() {
  for (const key of [...memory.keys()]) if (key.startsWith("user:")) memory.delete(key);
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX + "user:")) localStorage.removeItem(k);
    }
  } catch {}
}
