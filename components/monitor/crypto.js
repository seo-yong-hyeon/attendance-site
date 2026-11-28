// 교실마다 교사용 서명 키를 하나씩 만듭니다.
// 개인키는 이 브라우저에만 저장되고, 학생 PC 에는 공개키만 연결 코드에 담겨 들어갑니다.
// 학생 PC 는 이 개인키로 서명된 연결 요청만 받으므로, 코드를 아는 학생이 다른 PC 를 조종할 수 없습니다.

const ALGO = { name: "ECDSA", namedCurve: "P-256" };

export async function createRoom(name) {
  const kp = await crypto.subtle.generateKey(ALGO, true, ["sign", "verify"]);
  return {
    id: crypto.randomUUID(),
    name,
    priv: await crypto.subtle.exportKey("jwk", kp.privateKey),
    pub: bytesToB64(new Uint8Array(await crypto.subtle.exportKey("spki", kp.publicKey))),
  };
}

// 학생 PC 에이전트(class-monitor/src/pairing.js)가 읽는 형식입니다.
export function pairingCode(room) {
  const j = {
    v: 1,
    u: process.env.NEXT_PUBLIC_SUPABASE_URL,
    k: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    r: room.id,
    n: room.name,
    p: room.pub,
  };
  return bytesToB64(new TextEncoder().encode(JSON.stringify(j)));
}

export function importSigner(room) {
  return crypto.subtle.importKey("jwk", room.priv, ALGO, false, ["sign"]);
}

// 에이전트 쪽 offerText 와 순서가 같아야 합니다.
function offerText(roomId, m) {
  return ["class-monitor-offer", roomId, m.to, m.session, m.ts, m.nonce, m.sdp].join("\n");
}

export async function signOffer(key, roomId, m) {
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(offerText(roomId, m))
  );
  return bytesToB64(new Uint8Array(sig));
}

function bytesToB64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
