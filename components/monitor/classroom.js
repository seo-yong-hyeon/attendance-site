import { supabase } from "../../lib/supabaseClient";
import { importSigner, signCommand, signOffer } from "./crypto";

// 교실 하나에 대한 연결을 관리합니다.
// Supabase 실시간 채널로는 "누가 켜져 있는지"와 연결 요청/응답만 주고받고,
// 화면 영상과 제어 명령은 WebRTC 로 학생 PC 와 직접 주고받습니다.
// 직접 연결이 안 되는 PC 에는 잠금·메시지 같은 명령을 서명해서 서버로 대신 보냅니다.

// 교사 PC 와 학생 PC 가 다른 망(무선/유선 등)에 있을 때 바깥 주소로라도 연결해 보려고 STUN 을 씁니다.
const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }];

// 서버를 거쳐도 되는 명령. 마우스처럼 자주 보내는 것은 빼둡니다.
const RELAY = new Set(["lock", "unlock", "message", "url", "power", "text", "key"]);

// 이만큼 연달아 실패하면 "화면 연결 실패"로 보여 줍니다.
const FAIL_LIMIT = 2;

export class Classroom {
  constructor(room, onChange) {
    this.room = room;
    this.onChange = onChange;
    this.session = crypto.randomUUID();
    this.peers = new Map(); // PC 이름 → { pc, dc, stream, state, timer }
    this.online = new Set();
    this.meta = new Map(); // PC 이름 → { ips, v }  (에이전트가 presence 로 알려 줌)
    this.locked = new Map(); // PC 이름 → 잠금 여부
    this.fails = new Map(); // PC 이름 → 연속 실패 횟수
    this.server = "연결 중";
    this.closed = false;
  }

  async start() {
    this.signer = await importSigner(this.room);
    if (this.closed) return; // 키를 읽는 사이에 화면이 닫힌 경우
    this.channel = supabase.channel(`monitor:${this.room.id}`, {
      config: { broadcast: { self: false } },
    });
    this.channel.on("presence", { event: "sync" }, () => this.syncPresence());
    this.channel.on("broadcast", { event: "answer" }, ({ payload }) => this.onAnswer(payload));
    this.channel.on("broadcast", { event: "state" }, ({ payload }) => {
      if (payload?.pc) {
        this.locked.set(payload.pc, !!payload.locked);
        this.emit();
      }
    });
    this.channel.subscribe((s) => {
      this.server = s === "SUBSCRIBED" ? "연결됨" : "연결 중";
      this.emit();
    });
  }

  stop() {
    this.closed = true;
    for (const id of [...this.peers.keys()]) this.drop(id);
    if (this.channel) supabase.removeChannel(this.channel);
  }

  syncPresence() {
    const state = this.channel.presenceState();
    this.online = new Set(Object.keys(state));
    for (const id of this.online) {
      // 컴퓨터 이름이 같은 PC 가 여러 대면 한 이름 아래 여러 개로 들어옵니다. 화면에서 알려 주려고 모두 셉니다.
      const all = state[id] || [];
      const m = all[0] || {};
      this.meta.set(id, { ips: m.ips || [], v: m.v || "", count: all.length, allIps: all.flatMap((x) => x.ips || []) });
      if (m.locked !== undefined) this.locked.set(id, !!m.locked);
      const p = this.peers.get(id);
      if (!p || p.state === "끊김") this.call(id);
    }
    for (const id of [...this.peers.keys()]) if (!this.online.has(id)) this.drop(id);
    this.emit();
  }

  async call(id) {
    this.drop(id);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const peer = { pc, dc: null, stream: null, state: "연결 중", timer: null };
    this.peers.set(id, peer);

    pc.addTransceiver("video", { direction: "recvonly" });
    peer.dc = pc.createDataChannel("ctl");
    peer.dc.onopen = () => {
      this.fails.set(id, 0);
      this.setState(id, peer, "연결됨");
    };
    peer.dc.onmessage = (e) => this.onPeerMessage(id, e.data);
    pc.ontrack = (e) => {
      peer.stream = new MediaStream([e.track]);
      this.emit();
    };
    pc.onconnectionstatechange = () => {
      if (["failed", "disconnected", "closed"].includes(pc.connectionState)) this.retry(id, peer);
    };
    // 학생 PC 가 응답하지 않으면 잠시 뒤 다시 요청합니다.
    peer.timer = setTimeout(() => {
      if (peer.state !== "연결됨") this.retry(id, peer);
    }, 15000);

    await pc.setLocalDescription(await pc.createOffer());
    await iceDone(pc);
    if (this.peers.get(id) !== peer) return;

    const msg = {
      to: id,
      session: this.session,
      ts: Date.now(),
      nonce: crypto.randomUUID(),
      sdp: pc.localDescription.sdp,
    };
    msg.sig = await signOffer(this.signer, this.room.id, msg);
    this.channel.send({ type: "broadcast", event: "offer", payload: msg });
    this.emit();
  }

  retry(id, peer) {
    if (this.peers.get(id) !== peer || this.closed) return;
    if (peer.state !== "끊김") this.fails.set(id, (this.fails.get(id) || 0) + 1);
    this.setState(id, peer, "끊김");
    clearTimeout(peer.timer);
    // 계속 실패하는 PC 는 너무 자주 다시 시도하지 않습니다.
    const wait = (this.fails.get(id) || 0) >= FAIL_LIMIT ? 15000 : 3000;
    peer.timer = setTimeout(() => {
      if (this.peers.get(id) === peer && this.online.has(id)) this.call(id);
    }, wait);
  }

  drop(id) {
    const p = this.peers.get(id);
    if (!p) return;
    this.peers.delete(id);
    clearTimeout(p.timer);
    try {
      p.pc.close();
    } catch {}
  }

  async onAnswer(m) {
    if (!m || m.to !== this.session) return;
    const peer = this.peers.get(m.pc);
    if (!peer || peer.pc.signalingState !== "have-local-offer") return;
    try {
      await peer.pc.setRemoteDescription({ type: "answer", sdp: m.sdp });
    } catch {}
  }

  onPeerMessage(id, data) {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.t === "info" || m.t === "state") {
      this.locked.set(id, !!m.locked);
      this.emit();
    }
  }

  setState(id, peer, state) {
    if (this.peers.get(id) !== peer) return;
    peer.state = state;
    this.emit();
  }

  send(id, msg) {
    const p = this.peers.get(id);
    if (p?.dc?.readyState === "open") p.dc.send(JSON.stringify(msg));
    else if (RELAY.has(msg.t) && this.online.has(id)) this.relay(id, msg);
  }

  sendAll(msg) {
    for (const id of this.online) this.send(id, msg);
  }

  async relay(id, msg) {
    const m = { to: id, session: this.session, ts: Date.now(), nonce: crypto.randomUUID(), body: JSON.stringify(msg) };
    m.sig = await signCommand(this.signer, this.room.id, m);
    this.channel.send({ type: "broadcast", event: "cmd", payload: m });
  }

  emit() {
    if (this.closed) return;
    const ids = new Set([...this.online, ...this.peers.keys()]);
    const list = [...ids].map((id) => {
      const p = this.peers.get(id);
      let state = p?.state || "꺼짐";
      if (state !== "연결됨" && this.online.has(id) && (this.fails.get(id) || 0) >= FAIL_LIMIT) state = "화면 연결 실패";
      return {
        id,
        state,
        stream: p?.stream || null,
        locked: !!this.locked.get(id),
        ips: this.meta.get(id)?.ips || [],
        version: this.meta.get(id)?.v || "",
        // 같은 컴퓨터 이름으로 켜져 있는 PC 수 (1 이 정상)
        count: this.online.has(id) ? this.meta.get(id)?.count || 1 : 0,
        allIps: this.meta.get(id)?.allIps || [],
      };
    });
    this.onChange({ server: this.server, pcs: list });
  }
}

function iceDone(pc) {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 3000);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(timer);
        resolve();
      }
    });
  });
}
