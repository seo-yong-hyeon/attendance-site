import { supabase } from "../../lib/supabaseClient";
import { importSigner, signOffer } from "./crypto";

// 교실 하나에 대한 연결을 관리합니다.
// Supabase 실시간 채널로는 "누가 켜져 있는지"와 연결 요청/응답만 주고받고,
// 화면 영상과 제어 명령은 WebRTC 로 학생 PC 와 직접 주고받습니다.
export class Classroom {
  constructor(room, onChange) {
    this.room = room;
    this.onChange = onChange;
    this.session = crypto.randomUUID();
    this.peers = new Map(); // PC 이름 → { pc, dc, stream, state, locked, timer }
    this.online = new Set();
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
    this.online = new Set(Object.keys(this.channel.presenceState()));
    for (const id of this.online) {
      const p = this.peers.get(id);
      if (!p || p.state === "끊김") this.call(id);
    }
    for (const id of [...this.peers.keys()]) if (!this.online.has(id)) this.drop(id);
    this.emit();
  }

  async call(id) {
    this.drop(id);
    const pc = new RTCPeerConnection({ iceServers: [] });
    const peer = { pc, dc: null, stream: null, state: "연결 중", locked: false, timer: null };
    this.peers.set(id, peer);

    pc.addTransceiver("video", { direction: "recvonly" });
    peer.dc = pc.createDataChannel("ctl");
    peer.dc.onopen = () => this.setState(id, peer, "연결됨");
    peer.dc.onmessage = (e) => this.onPeerMessage(peer, e.data);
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
    }, 10000);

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
    this.setState(id, peer, "끊김");
    clearTimeout(peer.timer);
    peer.timer = setTimeout(() => {
      if (this.peers.get(id) === peer && this.online.has(id)) this.call(id);
    }, 3000);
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

  onPeerMessage(peer, data) {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (m.t === "info" || m.t === "state") {
      peer.locked = !!m.locked;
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
  }

  sendAll(msg) {
    for (const id of this.peers.keys()) this.send(id, msg);
  }

  emit() {
    if (this.closed) return;
    const ids = new Set([...this.online, ...this.peers.keys()]);
    const list = [...ids].map((id) => {
      const p = this.peers.get(id);
      return { id, state: p?.state || "꺼짐", stream: p?.stream || null, locked: !!p?.locked };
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
