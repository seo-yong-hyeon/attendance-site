"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, Paperclip, Plus, Trash2, Upload, X } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import * as db from "../../lib/db";
import { readCache, writeCache } from "../../lib/cache";

// 공유 메모: 선생님은 쓰고(자동 저장), 학생은 로그인 없이 보고 복사합니다.
// 선생님이 고치면 학생 화면에도 바로 바뀝니다 (Supabase 실시간).

const SAVE_DELAY = 700;

export default function NotesApp() {
  const [notes, setNotes] = useState(null);
  const [error, setError] = useState("");
  const [staff, setStaff] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [saveState, setSaveState] = useState(""); // "", "저장 중…", "저장됨", "저장 실패"
  const [files, setFiles] = useState(null); // 첨부 파일. null = 007 SQL 을 아직 안 돌려서 쓸 수 없음
  const dirty = useRef(new Set()); // 아직 저장 안 된 메모 id (실시간 변경이 덮어쓰지 않게)
  const timers = useRef({});

  useEffect(() => {
    const pickFrom = (rows) => {
      const fromUrl = new URLSearchParams(location.search).get("note");
      setSelectedId((cur) => (rows.some((n) => n.id === cur) ? cur : rows.find((n) => n.id === fromUrl)?.id || rows[0]?.id || null));
    };

    // 지난번에 받은 메모를 먼저 보여 주고(누구나 보는 자료라 브라우저에 남겨 둠), 새로 받으면 바꿉니다.
    const cachedNotes = readCache("notes", { local: true });
    if (cachedNotes) {
      setNotes(cachedNotes);
      pickFrom(cachedNotes);
    }
    const cachedFiles = readCache("note_files", { local: true });
    if (cachedFiles) setFiles(cachedFiles);

    db.listNotes()
      .then((rows) => {
        writeCache("notes", rows, { local: true });
        // 새로 받는 사이에 고치기 시작한 메모는 내 화면의 내용을 그대로 둡니다.
        setNotes((prev) => rows.map((r) => (dirty.current.has(r.id) && prev?.find((n) => n.id === r.id)) || r));
        pickFrom(rows);
      })
      .catch((e) =>
        setError(
          e?.code === "42P01" || /shared_notes/.test(e?.message || "")
            ? "공유 메모 표를 아직 만들지 않았습니다. Supabase 에서 006_shared_notes.sql 을 실행해 주세요."
            : "메모를 불러오지 못했습니다: " + (e?.message || e)
        )
      );

    db.listNoteFiles()
      .then((rows) => {
        writeCache("note_files", rows, { local: true });
        setFiles(rows);
      })
      .catch(() => setFiles(null));

    const refreshStaff = () => db.amIStaff().then(setStaff);
    refreshStaff();
    const { data: sub } = supabase.auth.onAuthStateChange(() => refreshStaff());

    // 화면이 두 번 그려질 때(개발 모드) 같은 이름의 채널이 겹치지 않게 이름을 매번 다르게 합니다.
    const channel = supabase
      .channel(`shared_notes:${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shared_notes" }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "note_files" }, onFileChange)
      .subscribe();

    return () => {
      sub.subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, []);

  // 고치거나 실시간으로 바뀐 내용도 기억해 두어, 다른 탭에 다녀와도 최신 내용이 바로 보이게 합니다.
  useEffect(() => {
    if (notes) writeCache("notes", notes, { local: true });
  }, [notes]);
  useEffect(() => {
    if (files) writeCache("note_files", files, { local: true });
  }, [files]);

  function onFileChange({ eventType, new: row, old }) {
    if (eventType === "DELETE") removeFile(old.id);
    else addFile(row);
  }

  function addFile(row) {
    setFiles((prev) => (!prev || prev.some((f) => f.id === row.id) ? prev : [...prev, row]));
  }

  function removeFile(id) {
    setFiles((prev) => prev && prev.filter((f) => f.id !== id));
  }

  function onChange({ eventType, new: row, old }) {
    setNotes((prev) => {
      if (!prev) return prev;
      if (eventType === "DELETE") return prev.filter((n) => n.id !== old.id);
      if (dirty.current.has(row.id)) return prev; // 내가 고치는 중인 메모는 그대로 둡니다
      if (prev.some((n) => n.id === row.id)) return prev.map((n) => (n.id === row.id ? row : n));
      return [...prev, row];
    });
  }

  function select(id) {
    setSelectedId(id);
    history.replaceState(null, "", id ? `?note=${id}` : location.pathname);
  }

  function edit(id, fields) {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...fields } : n)));
    dirty.current.add(id);
    setSaveState("저장 중…");
    clearTimeout(timers.current[id]);
    timers.current[id] = setTimeout(() => save(id), SAVE_DELAY);
  }

  async function save(id) {
    const note = notesRef.current?.find((n) => n.id === id);
    if (!note) return;
    try {
      await db.updateNote(id, { title: note.title, content: note.content });
      // 저장하는 사이에 또 고쳤으면 다음 저장을 기다립니다.
      const latest = notesRef.current?.find((n) => n.id === id);
      if (latest && latest.title === note.title && latest.content === note.content) {
        dirty.current.delete(id);
        setSaveState("저장됨");
      }
    } catch {
      setSaveState("저장 실패");
    }
  }

  // save() 가 타이머 안에서 최신 메모를 보도록 ref 로 둡니다.
  const notesRef = useRef(notes);
  notesRef.current = notes;

  async function addNote() {
    try {
      const note = await db.createNote();
      setNotes((prev) => (prev.some((n) => n.id === note.id) ? prev : [...prev, note]));
      select(note.id);
    } catch (e) {
      alert("메모를 만들지 못했습니다: " + (e?.message || e));
    }
  }

  async function removeNote(note) {
    if (!confirm(`'${note.title}' 메모를 지울까요? 되돌릴 수 없습니다.`)) return;
    try {
      await db.deleteNote(note.id);
      setFiles((prev) => prev && prev.filter((f) => f.note_id !== note.id));
      const rest = notes.filter((n) => n.id !== note.id);
      setNotes(rest);
      select(rest[0]?.id || null);
    } catch (e) {
      alert("지우지 못했습니다: " + (e?.message || e));
    }
  }

  if (error)
    return <div className="rounded-3xl bg-white p-8 text-center text-sm text-red-600 shadow-sm">{error}</div>;
  // 메모를 불러오는 동안 메모 화면과 같은 크기의 빈 틀 (내용이 들어와도 화면이 출렁이지 않게)
  if (notes === null)
    return (
      <div className="overflow-hidden rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:flex" aria-busy="true">
        <div className="animate-pulse space-y-2 border-b border-slate-100 p-3 sm:w-56 sm:border-b-0 sm:border-r">
          <div className="h-9 rounded-xl bg-slate-100" />
          <div className="h-9 w-4/5 rounded-xl bg-slate-100" />
        </div>
        <div className="flex-1 animate-pulse p-4 sm:p-5">
          <div className="mb-3 h-9 w-1/3 rounded-lg bg-slate-100" />
          <div className="h-[60vh] rounded-2xl bg-slate-50" />
        </div>
      </div>
    );

  // 고른 메모가 없거나 지워졌으면 첫 메모를 보여 줍니다.
  const note = notes.find((n) => n.id === selectedId) || notes[0];

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-[0_4px_20px_rgba(15,23,42,0.08)] sm:flex">
      <aside className="border-b border-slate-100 p-3 sm:w-56 sm:shrink-0 sm:border-b-0 sm:border-r">
        <div className="flex gap-1 overflow-x-auto sm:flex-col">
          {notes.map((n) => (
            <button
              key={n.id}
              onClick={() => select(n.id)}
              className={`shrink-0 truncate rounded-xl px-3 py-2 text-left text-sm font-medium transition ${
                n.id === note?.id ? "bg-amber-100 text-amber-900" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {n.title || "제목 없음"}
            </button>
          ))}
          {staff && (
            <button
              onClick={addNote}
              className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            >
              <Plus size={15} /> 새 메모
            </button>
          )}
        </div>
        {notes.length === 0 && !staff && <p className="px-3 py-2 text-sm text-slate-400">아직 메모가 없습니다.</p>}
      </aside>

      <div className="min-w-0 flex-1 p-4 sm:p-5">
        {note ? (
          <>
            <NoteView
              key={note.id}
              note={note}
              staff={staff}
              saveState={saveState}
              onEdit={(fields) => edit(note.id, fields)}
              onDelete={() => removeNote(note)}
            />
            {files && (
              <Attachments
                key={`files-${note.id}`}
                noteId={note.id}
                files={files.filter((f) => f.note_id === note.id)}
                staff={staff}
                onAdded={addFile}
                onRemoved={removeFile}
              />
            )}
          </>
        ) : (
          <p className="py-16 text-center text-sm text-slate-400">
            {staff ? "왼쪽에서 새 메모를 만들어 주세요." : "선생님이 메모를 올리면 여기에 보입니다."}
          </p>
        )}

        {!staff && (
          <p className="mt-4 text-xs text-slate-400">
            선생님은 <Link href="/" className="underline">로그인</Link> 탭에서 로그인하면 여기서 바로 고칠 수 있습니다.
          </p>
        )}
      </div>
    </div>
  );
}

function NoteView({ note, staff, saveState, onEdit, onDelete }) {
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(note.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert("복사하지 못했습니다. 글자를 직접 드래그해서 복사해 주세요.");
    }
  }

  // 편집 칸에서 Tab 을 누르면 다음 칸으로 넘어가지 않고 들여쓰기(공백 4칸)를 넣습니다.
  function onKeyDown(e) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const t = e.currentTarget;
    const { selectionStart: s, selectionEnd: end, value } = t;
    const next = value.slice(0, s) + "    " + value.slice(end);
    onEdit({ content: next });
    requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {staff ? (
          <input
            value={note.title}
            onChange={(e) => onEdit({ title: e.target.value })}
            maxLength={100}
            className="min-w-0 flex-1 rounded-lg border border-transparent px-2 py-1 text-lg font-bold text-slate-900 hover:border-slate-200 focus:border-amber-400 focus:outline-none"
          />
        ) : (
          <h2 className="min-w-0 flex-1 truncate px-2 text-lg font-bold text-slate-900">{note.title}</h2>
        )}
        {staff && saveState && <span className="text-xs text-slate-400">{saveState}</span>}
        <button
          onClick={copyAll}
          className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-300"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "복사됨" : "전체 복사"}
        </button>
        {staff && (
          <button onClick={onDelete} className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" title="메모 삭제">
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {staff ? (
        <textarea
          value={note.content}
          onChange={(e) => onEdit({ content: e.target.value })}
          onKeyDown={onKeyDown}
          spellCheck={false}
          placeholder="여기에 코드나 메모를 쓰면 학생 화면에 바로 보입니다."
          className="h-[60vh] w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-4 font-mono text-[14px] leading-6 text-slate-800 focus:border-amber-400 focus:outline-none"
        />
      ) : (
        <pre className="h-[60vh] overflow-auto whitespace-pre rounded-2xl bg-slate-50 p-4 font-mono text-[14px] leading-6 text-slate-800">
          {note.content || <span className="text-slate-400">아직 내용이 없습니다.</span>}
        </pre>
      )}
    </>
  );
}

// 메모에 딸린 파일. 선생님은 올리고(버튼·끌어다 놓기) 지우고, 학생은 눌러서 내려받습니다.
function Attachments({ noteId, files, staff, onAdded, onRemoved }) {
  const [busy, setBusy] = useState("");
  const [over, setOver] = useState(false);
  const input = useRef(null);

  async function upload(list) {
    for (const file of list) {
      setBusy(`${file.name} 올리는 중…`);
      try {
        onAdded(await db.uploadNoteFile(noteId, file));
      } catch (e) {
        alert("올리지 못했습니다: " + (e?.message || e));
      }
    }
    setBusy("");
  }

  async function remove(file) {
    if (!confirm(`'${file.name}' 파일을 지울까요?`)) return;
    try {
      await db.deleteNoteFile(file);
      onRemoved(file.id);
    } catch (e) {
      alert("지우지 못했습니다: " + (e?.message || e));
    }
  }

  if (!staff && files.length === 0) return null;

  const drop = staff
    ? {
        onDragOver: (e) => {
          e.preventDefault();
          setOver(true);
        },
        onDragLeave: () => setOver(false),
        onDrop: (e) => {
          e.preventDefault();
          setOver(false);
          upload([...e.dataTransfer.files]);
        },
      }
    : {};

  return (
    <div
      {...drop}
      className={`mt-4 rounded-2xl border-2 border-dashed p-3 transition ${
        over ? "border-amber-400 bg-amber-50" : staff ? "border-slate-200" : "border-transparent bg-slate-50"
      }`}
    >
      <div className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-slate-700">
        <Paperclip size={15} /> 첨부 파일 {files.length > 0 && <span className="text-slate-400">{files.length}</span>}
        {staff && (
          <>
            <button
              onClick={() => input.current?.click()}
              disabled={!!busy}
              className="ml-auto flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              <Upload size={14} /> 파일 올리기
            </button>
            <input
              ref={input}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                upload([...e.target.files]);
                e.target.value = "";
              }}
            />
          </>
        )}
      </div>

      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm">
              <a href={db.noteFileUrl(f)} className="flex min-w-0 flex-1 items-center gap-2 text-slate-800 hover:text-amber-700">
                <Download size={15} className="shrink-0 text-slate-400" />
                <span className="truncate">{f.name}</span>
              </a>
              <span className="shrink-0 text-xs text-slate-400">{formatSize(f.size)}</span>
              {staff && (
                <button onClick={() => remove(f)} className="shrink-0 rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="파일 지우기">
                  <X size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {staff && (
        <p className="px-1 pt-1 text-xs text-slate-400">
          {busy || "여기에 파일을 끌어다 놓아도 됩니다. 파일당 20MB 까지, 누구나 내려받을 수 있습니다."}
        </p>
      )}
    </div>
  );
}

function formatSize(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
