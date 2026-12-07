"use client";

import { useEffect, useRef, useState } from "react";
import {
  Lock,
  Unlock,
  MessageSquare,
  Globe,
  KeyRound,
  Download,
  Upload,
  Trash2,
  Plus,
  X,
  MousePointer2,
  Type,
  Power,
  Pencil,
} from "lucide-react";
import { Classroom } from "./classroom";
import { createRoom, pairingCode } from "./crypto";

// 교실 목록과 교사 개인키는 이 브라우저에만 저장합니다. 다른 PC 에서 쓰려면 키 백업 파일로 옮깁니다.
const ROOMS_KEY = "class-monitor-rooms";
const ACTIVE_KEY = "class-monitor-active";
const labelsKey = (roomId) => `class-monitor-labels-${roomId}`;

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export default function MonitorApp() {
  const [rooms, setRooms] = useState(null);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    const rs = load(ROOMS_KEY, []);
    setRooms(rs);
    const a = load(ACTIVE_KEY, null);
    setActiveId(rs.find((r) => r.id === a)?.id || rs[0]?.id || null);
  }, []);

  function updateRooms(next, active) {
    setRooms(next);
    save(ROOMS_KEY, next);
    setActiveId(active);
    save(ACTIVE_KEY, active);
  }

  async function addRoom() {
    const name = prompt("교실 이름 (예: 컴퓨터실1)");
    if (!name?.trim()) return;
    const room = await createRoom(name.trim());
    updateRooms([...rooms, room], room.id);
  }

  function importRoom(file) {
    file.text().then((t) => {
      try {
        const room = JSON.parse(t);
        if (!room.id || !room.priv || !room.pub) throw new Error();
        updateRooms([...rooms.filter((r) => r.id !== room.id), room], room.id);
      } catch {
        alert("키 백업 파일이 아닙니다.");
      }
    });
  }

  function deleteRoom(room) {
    if (!confirm(`'${room.name}' 교실을 이 브라우저에서 지울까요?\n키 백업이 없으면 학생 PC 를 다시 연결해야 합니다.`)) return;
    const next = rooms.filter((r) => r.id !== room.id);
    updateRooms(next, next[0]?.id || null);
  }

  // 브라우저에 저장된 교실 목록을 읽기 전: 같은 자리를 잡아 둔다
  if (rooms === null)
    return <div className="h-40 animate-pulse rounded-3xl bg-white/70 shadow-[0_4px_20px_rgba(15,23,42,0.08)]" aria-busy="true" />;
  const room = rooms.find((r) => r.id === activeId);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold text-slate-900">교실</h2>
          <nav className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 empty:hidden">
            {rooms.map((r) => (
              <button
                key={r.id}
                onClick={() => updateRooms(rooms, r.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  r.id === activeId ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {r.name}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex gap-2">
            <HeaderButton icon={Plus} onClick={addRoom}>
              교실 추가
            </HeaderButton>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900">
              <Upload size={15} /> 키 가져오기
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => e.target.files[0] && importRoom(e.target.files[0])}
              />
            </label>
          </div>
        </div>
      </div>

      {room ? (
        <RoomView key={room.id} room={room} onDelete={() => deleteRoom(room)} />
      ) : (
        <div className="mx-auto mt-6 max-w-md rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] p-8 text-center">
          <h2 className="text-lg font-semibold text-slate-800">교실을 먼저 만드세요</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            교실을 만들면 연결 코드가 생깁니다. 학생 PC 에 ClassMonitor 를 설치하고 이 코드를 넣으면 여기에 화면이 나타납니다.
          </p>
          <button onClick={addRoom} className="mt-5 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-600">
            교실 만들기
          </button>
        </div>
      )}
    </div>
  );
}

function RoomView({ room, onDelete }) {
  const [snap, setSnap] = useState({ server: "연결 중", pcs: [] });
  const [labels, setLabels] = useState(() => load(labelsKey(room.id), {}));
  const [focusId, setFocusId] = useState(null);
  const [showCode, setShowCode] = useState(false);
  const classRef = useRef(null);

  useEffect(() => {
    const c = new Classroom(room, setSnap);
    classRef.current = c;
    c.start();
    return () => c.stop();
  }, [room]);

  const c = classRef.current;
  const label = (id) => labels[id] || id;
  const pcs = [...snap.pcs].sort((a, b) => label(a.id).localeCompare(label(b.id), "ko", { numeric: true }));
  const connected = pcs.filter((p) => p.state === "연결됨").length;
  const on = pcs.reduce((n, p) => n + p.count, 0);
  const dupes = pcs.filter((p) => p.count > 1);
  const focused = pcs.find((p) => p.id === focusId);

  function rename(id) {
    const v = prompt("이 PC 를 부를 이름 (예: 3번 자리)", labels[id] || "");
    if (v === null) return;
    const next = { ...labels };
    if (v.trim()) next[id] = v.trim();
    else delete next[id];
    setLabels(next);
    save(labelsKey(room.id), next);
  }

  function backup() {
    const blob = new Blob([JSON.stringify(room)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ClassMonitor-${room.name}-키.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] px-5 py-3">
        <span className="mr-2 text-sm text-slate-500">
          서버 {snap.server} · 켜진 PC <b className="text-slate-800">{on}</b>대 · 화면 연결 <b className="text-slate-800">{connected}</b>대
        </span>
        <ToolButton icon={Lock} onClick={() => c?.sendAll({ t: "lock", s: prompt("잠금 화면에 띄울 말 (비워도 됩니다)") ?? "" })}>
          전체 잠금
        </ToolButton>
        <ToolButton icon={Unlock} onClick={() => c?.sendAll({ t: "unlock" })}>
          전체 해제
        </ToolButton>
        <ToolButton icon={MessageSquare} onClick={() => ask("모든 학생에게 보낼 메시지", (s) => c?.sendAll({ t: "message", s }))}>
          전체 메시지
        </ToolButton>
        <ToolButton icon={Globe} onClick={() => askUrl((s) => c?.sendAll({ t: "url", s }))}>
          전체 사이트 열기
        </ToolButton>
        <div className="ml-auto flex gap-2">
          <ToolButton icon={KeyRound} onClick={() => setShowCode(true)}>
            연결 코드
          </ToolButton>
          <ToolButton icon={Download} onClick={backup}>
            키 백업
          </ToolButton>
          <ToolButton icon={Trash2} onClick={onDelete} danger>
            교실 삭제
          </ToolButton>
        </div>
      </div>

      {dupes.length > 0 && (
        <div className="rounded-3xl bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-900 ring-1 ring-amber-200">
          <b>컴퓨터 이름이 같은 PC 가 있습니다.</b> 이름이 같으면 한 칸으로 겹쳐서 한 대만 보입니다.
          학생 PC 마다 윈도우 컴퓨터 이름(설정 → 시스템 → 정보 → 이 PC 이름 바꾸기)을 다르게 바꾼 뒤 다시 켜 주세요.
          <ul className="mt-1 list-disc pl-5">
            {dupes.map((p) => (
              <li key={p.id}>
                {p.id}: {p.count}대 {p.allIps.length > 0 && <span className="text-amber-700">({p.allIps.join(", ")})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pcs.length === 0 ? (
        <p className="mt-12 text-center text-sm text-slate-600">
          켜져 있는 학생 PC 가 없습니다. 학생 PC 에 ClassMonitor 를 설치하고 연결 코드를 넣어 주세요.
        </p>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
          {pcs.map((p) => (
            <Tile key={p.id} pc={p} label={label(p.id)} onOpen={() => setFocusId(p.id)} />
          ))}
        </div>
      )}

      {focused && c && (
        <FocusView
          pc={focused}
          label={label(focused.id)}
          classroom={c}
          onRename={() => rename(focused.id)}
          onClose={() => setFocusId(null)}
        />
      )}

      {showCode && <CodeDialog room={room} onClose={() => setShowCode(false)} />}
    </>
  );
}

function Tile({ pc, label, onOpen }) {
  return (
    <button onClick={onOpen} className="overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-slate-200 hover:ring-2 hover:ring-indigo-400">
      <div className="relative aspect-video bg-slate-900">
        <Video stream={pc.stream} className="h-full w-full object-contain" />
        {!pc.stream && <NoVideo pc={pc} />}
        {pc.locked && (
          <span className="absolute right-2 top-2 rounded bg-red-600 p-1 text-white">
            <Lock size={14} />
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 px-3 py-2">
        <StateDot state={pc.state} />
        <span className="truncate text-sm font-medium text-slate-800">{label}</span>
        {pc.count > 1 && <span className="shrink-0 rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-800" title="컴퓨터 이름이 같은 PC 가 겹쳐 있습니다">{pc.count}대 겹침</span>}
        {label !== pc.id && <span className="truncate text-xs text-slate-400">{pc.id}</span>}
        {pc.ips.length > 0 && <span className="ml-auto truncate text-xs text-slate-400" title={pc.ips.join(", ")}>{pc.ips.join(", ")}</span>}
      </div>
    </button>
  );
}

// 화면이 안 올 때 이유를 보여 줍니다.
function NoVideo({ pc }) {
  return (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center text-sm text-slate-400">
      {pc.state}
      {pc.state === "화면 연결 실패" && (
        <span className="text-xs leading-5 text-slate-500">
          교사 PC 와 다른 망이거나 방화벽에 막혔습니다.
          <br />
          잠금·메시지·사이트 열기는 서버로 전달됩니다.
          {!pc.version && (
            <>
              <br />
              학생 PC 프로그램을 최신 버전으로 다시 설치하세요.
            </>
          )}
        </span>
      )}
    </span>
  );
}

function StateDot({ state }) {
  const color =
    state === "연결됨" ? "bg-green-500" : state === "꺼짐" ? "bg-slate-300" : state === "화면 연결 실패" ? "bg-red-500" : "bg-amber-400";
  return <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`} title={state} />;
}

function Video({ stream, className, videoRef }) {
  const own = useRef(null);
  const ref = videoRef || own;
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay muted playsInline className={className} />;
}

// 확장키 플래그가 필요한 키들 (윈도우 SendInput 기준)
const EXTENDED = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Insert", "Delete", "Home", "End",
  "PageUp", "PageDown", "ControlRight", "AltRight", "MetaLeft", "MetaRight", "NumpadDivide", "NumpadEnter",
  "PrintScreen", "ContextMenu",
]);

function FocusView({ pc, label, classroom, onRename, onClose }) {
  const [control, setControl] = useState(false);
  const videoRef = useRef(null);
  const pressed = useRef(new Set());
  const pendingMove = useRef(null);
  const send = (m) => classroom.send(pc.id, m);

  // 크게 보는 동안만 고화질로 받습니다.
  useEffect(() => {
    send({ t: "mode", v: "focus" });
    return () => {
      releaseKeys();
      send({ t: "mode", v: "grid" });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pc.id, pc.state]);

  function releaseKeys() {
    for (const k of pressed.current) send({ t: "key", a: "up", vk: k.vk, ext: k.ext });
    pressed.current.clear();
  }

  // 화면 속 영상 위치 → 학생 화면 기준 0~1 좌표
  function pos(e) {
    const v = videoRef.current;
    if (!v?.videoWidth) return null;
    const r = v.getBoundingClientRect();
    const s = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);
    const w = v.videoWidth * s;
    const h = v.videoHeight * s;
    const x = (e.clientX - r.left - (r.width - w) / 2) / w;
    const y = (e.clientY - r.top - (r.height - h) / 2) / h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { x, y };
  }

  function onMouse(e, a) {
    if (!control) return;
    const p = pos(e);
    if (!p) return;
    if (a === "move") {
      // 마우스 이동은 화면 갱신 한 번에 한 번만 보냅니다.
      const first = !pendingMove.current;
      pendingMove.current = p;
      if (first)
        requestAnimationFrame(() => {
          send({ t: "mouse", a: "move", ...pendingMove.current });
          pendingMove.current = null;
        });
      return;
    }
    e.preventDefault();
    e.currentTarget.focus();
    send({ t: "mouse", a, b: e.button, ...p });
  }

  function onKey(e, a) {
    if (!control) return;
    e.preventDefault();
    if (e.keyCode === 229 || !e.keyCode) return; // 교사 PC 쪽 한글 입력 조합 중
    const k = { vk: e.keyCode, ext: EXTENDED.has(e.code) };
    if (a === "down") pressed.current.add(k);
    else for (const x of pressed.current) if (x.vk === k.vk) pressed.current.delete(x);
    send({ t: "key", a, ...k });
  }

  function closeWindow() {
    send({ t: "key", a: "down", vk: 18 });
    send({ t: "key", a: "down", vk: 115 });
    send({ t: "key", a: "up", vk: 115 });
    send({ t: "key", a: "up", vk: 18 });
  }

  function powerAction() {
    const v = prompt(`${label}\n1 = 로그아웃, 2 = 다시 시작, 3 = 끄기\n저장하지 않은 작업은 사라집니다.`);
    const act = { 1: "logoff", 2: "restart", 3: "shutdown" }[v?.trim()];
    if (act) send({ t: "power", v: act });
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950">
      <div className="flex flex-wrap items-center gap-2 bg-slate-800 px-4 py-2">
        <StateDot state={pc.state} />
        <span className="font-semibold text-white">{label}</span>
        <button onClick={onRename} className="text-slate-400 hover:text-white" title="이름 바꾸기">
          <Pencil size={14} />
        </button>
        <div className="ml-4 flex flex-wrap gap-1.5">
          <DarkButton icon={MousePointer2} active={control} onClick={() => setControl((v) => !v)}>
            {control ? "원격 제어 중" : "원격 제어"}
          </DarkButton>
          <DarkButton icon={pc.locked ? Unlock : Lock} onClick={() => send(pc.locked ? { t: "unlock" } : { t: "lock", s: "" })}>
            {pc.locked ? "잠금 해제" : "잠금"}
          </DarkButton>
          <DarkButton icon={MessageSquare} onClick={() => ask("보낼 메시지", (s) => send({ t: "message", s }))}>
            메시지
          </DarkButton>
          <DarkButton icon={Globe} onClick={() => askUrl((s) => send({ t: "url", s }))}>
            사이트 열기
          </DarkButton>
          <DarkButton icon={Type} onClick={() => ask("학생 PC 에 입력할 글자 (한글 가능)", (s) => send({ t: "text", s }))}>
            글자 입력
          </DarkButton>
          <DarkButton icon={X} onClick={closeWindow}>
            맨 앞 창 닫기
          </DarkButton>
          <DarkButton icon={Power} onClick={powerAction}>
            전원
          </DarkButton>
        </div>
        <button onClick={onClose} className="ml-auto rounded-md p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white" title="닫기">
          <X size={20} />
        </button>
      </div>

      <div
        tabIndex={0}
        className={`relative flex-1 outline-none ${control ? "cursor-none" : ""}`}
        onMouseMove={(e) => onMouse(e, "move")}
        onMouseDown={(e) => onMouse(e, "down")}
        onMouseUp={(e) => onMouse(e, "up")}
        onWheel={(e) => control && send({ t: "wheel", dy: -Math.sign(e.deltaY) * 120 })}
        onContextMenu={(e) => control && e.preventDefault()}
        onKeyDown={(e) => onKey(e, "down")}
        onKeyUp={(e) => onKey(e, "up")}
        onBlur={releaseKeys}
      >
        <Video stream={pc.stream} videoRef={videoRef} className="absolute inset-0 h-full w-full object-contain" />
        {!pc.stream && <NoVideo pc={pc} />}
        {control && (
          <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-black/60 px-3 py-1 text-xs text-white">
            화면을 한 번 클릭하면 키보드도 학생 PC 로 들어갑니다 · Ctrl+Alt+Del 은 보낼 수 없습니다
          </span>
        )}
      </div>
    </div>
  );
}

function CodeDialog({ room, onClose }) {
  const code = pairingCode(room);
  const [copied, setCopied] = useState(false);
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    a.download = "pairing.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-slate-800">{room.name} 연결 코드</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          학생 PC 에서 ClassMonitor 를 처음 켜면 나오는 창에 붙여넣으세요.
          <br />
          또는 <b>pairing.txt</b> 로 받아 설치 파일과 같은 폴더에 두면 설치할 때 자동으로 들어갑니다.
        </p>
        <textarea readOnly value={code} className="mt-4 h-36 w-full resize-none rounded-lg border border-slate-300 p-2 font-mono text-xs" />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={download} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
            pairing.txt 받기
          </button>
          <button
            onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {copied ? "복사됨" : "복사"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ask(question, then) {
  const v = prompt(question);
  if (v?.trim()) then(v.trim());
}

function askUrl(then) {
  ask("열 사이트 주소", (s) => then(/^https?:\/\//i.test(s) ? s : `https://${s}`));
}

function HeaderButton({ icon: Icon, children, onClick }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900">
      <Icon size={15} /> {children}
    </button>
  );
}

function ToolButton({ icon: Icon, children, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm ${
        danger ? "border-red-200 text-red-600 hover:bg-red-50" : "border-slate-200 text-slate-700 hover:bg-slate-50"
      }`}
    >
      <Icon size={15} /> {children}
    </button>
  );
}

function DarkButton({ icon: Icon, children, onClick, active }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm ${
        active ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-slate-700"
      }`}
    >
      <Icon size={15} /> {children}
    </button>
  );
}
