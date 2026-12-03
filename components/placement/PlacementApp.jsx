"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileDown,
  FileUp,
  GraduationCap,
  Megaphone,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import UploadPanel from "./UploadPanel";
import ClassBoard, { StatsTable, ViewOptionsBar } from "./ClassBoard";
import SeparationModal from "./SeparationModal";
import { parseExcelFile, parsePdfFile } from "./fileProcessing";
import {
  backupToJson,
  exportConfirmationPdf,
  exportNeisExcel,
  exportPublicPdf,
  readBackupFile,
} from "./exporters";
import {
  attachUniqueIdsToClassData,
  buildExcelPrevMap,
  calculateClassViolations,
  cloneBoardState,
  countMissingUniqueIds,
  findDuplicateNumbers,
  getValidClasses,
  getViolationDetails,
  loadBoardFromStorage,
  loadExcelRoster,
  loadRecentGrades,
  loadSchoolName,
  loadSeparationGroups,
  loadSeparationTeams,
  loadViewOptions,
  nextNumber,
  saveBoardToStorage,
  saveExcelRoster,
  saveRecentGrade,
  saveSchoolName,
  saveSeparationGroups,
  saveSeparationTeams,
  saveViewOptions,
  matchesSearch,
  slimExcelRoster,
  sortClassDataByName,
  studentKey,
} from "./placementModel";

const SESSION_KEY = "placement_session_grade";
const EMPTY_BOARD = { classData: {}, history: [], changedStudents: new Set(), movedStudents: new Set() };

export default function PlacementApp() {
  // undefined: 아직 확인 전 · null: 학년 선택 화면 · 문자열: 그 학년 작업 화면
  const [grade, setGrade] = useState(undefined);

  useEffect(() => {
    setGrade(sessionStorage.getItem(SESSION_KEY) || null);
  }, []);

  // 지난번 학년을 확인하는 동안 학년 선택 화면이 잠깐 보였다 사라지지 않도록 빈 틀만 둔다
  if (grade === undefined) return <div className="mx-auto h-56 max-w-sm animate-pulse rounded-3xl bg-white/70" aria-busy="true" />;
  if (!grade) return <GradeGate onEnter={setGrade} />;
  return <PlacementDashboard grade={grade} onChangeGrade={() => setGrade(null)} />;
}

function GradeGate({ onEnter }) {
  const [value, setValue] = useState("");
  // 브라우저 저장소는 화면이 뜬 뒤에 읽는다 (서버에서 그린 화면과 달라지면 hydration 오류)
  const [recentGrades, setRecentGrades] = useState([]);
  useEffect(() => setRecentGrades(loadRecentGrades()), []);

  function submit(e) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    saveRecentGrade(trimmed);
    sessionStorage.setItem(SESSION_KEY, trimmed);
    onEnter(trimmed);
  }

  return (
    <div className="mx-auto max-w-sm rounded-3xl bg-white p-8 text-center shadow-[0_4px_20px_rgba(15,23,42,0.08)]">
      <GraduationCap size={28} className="mx-auto mb-2 text-indigo-500" />
      <h2 className="text-base font-semibold text-slate-800">반편성 — 학년 선택</h2>
      <p className="mt-1 text-xs text-slate-500">
        학년별로 데이터가 나뉘어 저장됩니다. (예: 3학년)
      </p>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          list="placementGradeList"
          placeholder="학년 입력 (예: 3학년)"
          autoFocus
          className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-[15px] outline-none focus:border-indigo-300 focus:bg-white"
        />
        <datalist id="placementGradeList">
          {recentGrades.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-xl bg-indigo-500 py-3 text-[15px] font-semibold text-white hover:bg-indigo-600 disabled:opacity-40"
        >
          시작
        </button>
      </form>
    </div>
  );
}

function PlacementDashboard({ grade, onChangeGrade }) {
  const [board, setBoard] = useState(EMPTY_BOARD);
  const [excelLoaded, setExcelLoaded] = useState(false);
  const [pdfLoaded, setPdfLoaded] = useState(false);
  const [excelUploadedAt, setExcelUploadedAt] = useState(null);
  const [pdfUploadedAt, setPdfUploadedAt] = useState(null);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [viewOptions, setViewOptionsState] = useState(() => loadViewOptions(grade));
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);
  const [undoAvailable, setUndoAvailable] = useState(false);
  const [separationGroups, setSeparationGroups] = useState([]);
  const [separationTeams, setSeparationTeams] = useState([]);
  const [separationModalOpen, setSeparationModalOpen] = useState(false);
  const [tooltip, setTooltip] = useState(null);
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  // 작업 화면에서 "파일 다시 올리기"를 눌렀을 때 업로드 화면을 다시 보여 준다
  const [reuploading, setReuploading] = useState(false);
  // 브라우저 저장이 실패하면 계속 경고한다 (다음 저장이 성공하면 사라짐)
  const [saveFailed, setSaveFailed] = useState(false);
  // PDF·엑셀 제목과 파일 이름에 들어가는 학교 이름 (이 브라우저에 저장)
  const [schoolName, setSchoolName] = useState("");
  const [search, setSearch] = useState("");

  const matchingMapsRef = useRef(null);
  const undoStackRef = useRef([]);
  const memoSaveTimer = useRef(null);
  const uploadsNotifiedRef = useRef(false);
  const restoreInputRef = useRef(null);

  // 학년 진입 시 저장된 데이터 로드
  useEffect(() => {
    const loaded = loadBoardFromStorage(grade);
    setBoard(loaded);
    const hasData = getValidClasses(loaded.classData).length > 0;
    // 엑셀 원장(매칭에 필요한 칸만)도 저장해 두므로, 새로고침 뒤에 PDF 만 다시 올려도 학번이 붙는다
    const roster = loadExcelRoster(grade);
    matchingMapsRef.current = roster ? buildExcelPrevMap(roster) : null;
    setPdfLoaded(hasData);
    setExcelLoaded(hasData || !!roster);
    setReuploading(false);
    setSearch("");
    setSchoolName(loadSchoolName());
    setViewOptionsState(loadViewOptions(grade));
    setSeparationGroups(loadSeparationGroups(grade));
    setSeparationTeams(loadSeparationTeams(grade));
    undoStackRef.current = [];
    setUndoAvailable(false);
    uploadsNotifiedRef.current = false;
    setSelectedStudents([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grade]);

  function persist(nextBoard) {
    setBoard(nextBoard);
    setSaveFailed(!saveBoardToStorage(grade, nextBoard));
  }

  function pushUndoSnapshot() {
    undoStackRef.current = [...undoStackRef.current.slice(-19), cloneBoardState(board)];
    setUndoAvailable(true);
  }

  function checkUploadsReady(nextExcel, nextPdf) {
    if (nextExcel && nextPdf && !uploadsNotifiedRef.current) {
      uploadsNotifiedRef.current = true;
      alert("업로드가 완료되었습니다!");
    }
  }

  async function handleExcelFile(file) {
    setError("");
    setBusy("엑셀 파일을 분석 중입니다...");
    try {
      const rows = slimExcelRoster(await parseExcelFile(file));
      const maps = buildExcelPrevMap(rows);
      matchingMapsRef.current = maps;
      if (!saveExcelRoster(grade, rows)) {
        setError("브라우저 저장 공간이 부족해 엑셀 매칭 정보를 저장하지 못했습니다. 새로고침하면 엑셀을 다시 올려야 합니다.");
      }

      // 새 엑셀 기준으로 학번을 다시 맞춘다 (예전 엑셀로 붙은 학번도 바뀜)
      const nextClassData = attachUniqueIdsToClassData(board.classData, maps, { overwrite: true });
      const nextBoard = { ...board, classData: nextClassData };
      persist(nextBoard);

      setExcelLoaded(true);
      setExcelUploadedAt(new Date());
      checkUploadsReady(true, pdfLoaded);
    } catch (e) {
      console.error(e);
      setError("엑셀 파일 처리 중 오류가 발생했습니다.");
    } finally {
      setBusy(null);
    }
  }

  // 새 PDF 는 지금 작업 화면(바꾸기·이동·메모)을 통째로 바꾼다. 작업한 게 있으면 먼저 묻는다.
  function confirmReplaceBoard() {
    if (getValidClasses(board.classData).length === 0) return true;
    return confirm(
      `지금 반편성 화면이 새 PDF 내용으로 바뀝니다.\n` +
        `바꾸기·이동 ${board.history.length}건과 메모가 사라지고 되돌릴 수 없습니다.\n` +
        `필요하면 먼저 "백업"을 받아 두세요.\n\n계속할까요?`
    );
  }

  async function handlePdfFile(file, { confirmed = false } = {}) {
    if (!confirmed && !confirmReplaceBoard()) return;
    setError("");
    setBusy("PDF 파일을 분석 중입니다...");
    try {
      let nextClassData = await parsePdfFile(file);
      if (matchingMapsRef.current) {
        nextClassData = attachUniqueIdsToClassData(nextClassData, matchingMapsRef.current);
      }
      const nextBoard = {
        classData: nextClassData,
        history: [],
        changedStudents: new Set(),
        movedStudents: new Set(),
      };
      persist(nextBoard);
      undoStackRef.current = [];
      setUndoAvailable(false);
      setSelectedStudents([]);

      setPdfLoaded(true);
      setPdfUploadedAt(new Date());
      setReuploading(false);
      checkUploadsReady(excelLoaded, true);
    } catch (e) {
      console.error(e);
      setError("PDF 파일 처리 중 오류가 발생했습니다.");
    } finally {
      setBusy(null);
    }
  }

  async function handleApplySample() {
    setSampleModalOpen(false);
    // 샘플은 엑셀부터 적용하므로, 지금 작업을 지울지 미리 묻는다
    if (!confirmReplaceBoard()) return;
    setError("");
    setBusy("샘플 파일(엑셀 + PDF)을 불러오는 중입니다...");
    try {
      const [excelRes, pdfRes] = await Promise.all([
        fetch("/placement/sample.xlsx"),
        fetch("/placement/sample.pdf"),
      ]);
      if (!excelRes.ok) throw new Error("샘플 엑셀 파일을 불러올 수 없습니다.");
      if (!pdfRes.ok) throw new Error("샘플 PDF 파일을 불러올 수 없습니다.");

      const [excelBlob, pdfBlob] = await Promise.all([excelRes.blob(), pdfRes.blob()]);
      const excelFile = new File([excelBlob], "sample.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const pdfFile = new File([pdfBlob], "sample.pdf", { type: "application/pdf" });

      setBusy(null);
      // 엑셀을 먼저 처리해야 매칭 맵이 준비된 상태에서 PDF 파싱 시 학번이 바로 붙는다.
      await handleExcelFile(excelFile);
      await handlePdfFile(pdfFile, { confirmed: true });
    } catch (e) {
      console.error(e);
      setError(e.message || "샘플 파일 적용 중 오류가 발생했습니다.");
      setBusy(null);
    }
  }

  async function handleRestoreFile(file) {
    try {
      const data = await readBackupFile(file);
      const savedTime = data.savedAt ? new Date(data.savedAt).toLocaleString("ko-KR") : "알 수 없음";
      if (
        !confirm(
          `다음 백업을 복원하시겠습니까?\n\n학교: ${data.schoolName || "알 수 없음"}\n학년: ${
            data.grade || "알 수 없음"
          }\n저장 시간: ${savedTime}`
        )
      ) {
        return;
      }

      const nextBoard = {
        classData: data.classData,
        history: data.history || [],
        changedStudents: new Set(data.changedStudents || []),
        movedStudents: new Set(data.movedStudents || []),
      };
      persist(nextBoard);

      if (!schoolName && data.schoolName) updateSchoolName(data.schoolName);

      const groups = data.separationGroups || [];
      const teams = data.separationTeams || [];
      setSeparationGroups(groups);
      saveSeparationGroups(grade, groups);
      setSeparationTeams(teams);
      saveSeparationTeams(grade, teams);

      const hasClassData = getValidClasses(nextBoard.classData).length > 0;
      setPdfLoaded(hasClassData);
      setExcelLoaded(hasClassData);
      undoStackRef.current = [];
      setUndoAvailable(false);
      setSelectedStudents([]);

      alert("복원이 완료되었습니다!");
    } catch (e) {
      console.error(e);
      alert(e.message || "백업 파일을 불러오는 중 오류가 발생했습니다.");
    }
  }

  function handleSelect(cls, index) {
    setSelectedStudents((prev) => {
      const exists = prev.some((s) => s.cls === cls && s.index === index);
      if (exists) return prev.filter((s) => !(s.cls === cls && s.index === index));
      return [...prev, { cls, index }];
    });
  }

  function handleMemoChange(cls, index, value) {
    setBoard((prev) => {
      const students = [...(prev.classData[cls] || [])];
      students[index] = { ...students[index], 특이사항: value };
      const next = { ...prev, classData: { ...prev.classData, [cls]: students } };
      clearTimeout(memoSaveTimer.current);
      memoSaveTimer.current = setTimeout(() => setSaveFailed(!saveBoardToStorage(grade, next)), 300);
      return next;
    });
  }

  function handleSwap() {
    if (selectedStudents.length !== 2) {
      alert("두 명의 학생을 선택해야 합니다.");
      return;
    }
    const [first, second] = selectedStudents;
    if (first.cls === second.cls) {
      if (!confirm("같은 반 학생 2명을 선택했습니다. 그래도 바꾸시겠습니까?")) {
        setSelectedStudents([]);
        return;
      }
    }

    pushUndoSnapshot();

    const classData = { ...board.classData };
    const firstArr = [...classData[first.cls]];
    const secondArr = first.cls === second.cls ? firstArr : [...classData[second.cls]];
    const temp = firstArr[first.index];
    const other = secondArr[second.index];
    // 자리를 바꿀 때 번호는 자리에 남긴다. 학생이 원래 번호를 들고 가면 그 반에 같은 번호가 두 명 생긴다.
    firstArr[first.index] = { ...other, 번호: temp.번호 };
    secondArr[second.index] = { ...temp, 번호: other.번호 };
    classData[first.cls] = firstArr;
    classData[second.cls] = secondArr;

    const changedStudents = new Set(board.changedStudents);
    changedStudents.add(studentKey(firstArr[first.index]));
    changedStudents.add(studentKey(secondArr[second.index]));

    const [, fromClass1] = first.cls.split("-");
    const [, fromClass2] = second.cls.split("-");
    const history = [
      ...board.history,
      `(바꿈) ${fromClass1}반 ${temp.성명} ⇔ ${fromClass2}반 ${firstArr[first.index].성명}`,
    ];

    persist({ classData, history, changedStudents, movedStudents: board.movedStudents });
    setSelectedStudents([]);
  }

  function openMoveMenu() {
    if (selectedStudents.length === 0) {
      alert("이동할 학생을 선택하세요.");
      return;
    }
    setMoveMenuOpen(true);
  }

  function handleMoveTo(targetClass) {
    setMoveMenuOpen(false);
    if (!targetClass) return;
    if (!board.classData[targetClass]) return;

    pushUndoSnapshot();

    const classData = { ...board.classData };
    const movedStudents = new Set(board.movedStudents);
    const history = [...board.history];

    const sortedSelected = [...selectedStudents].sort((a, b) => b.index - a.index);
    const bySource = {};
    sortedSelected.forEach(({ cls, index }) => (bySource[cls] ??= classData[cls] ? [...classData[cls]] : []));
    Object.keys(bySource).forEach((cls) => (classData[cls] = bySource[cls]));

    const moving = [];
    sortedSelected.forEach(({ cls, index }) => {
      const student = classData[cls][index];
      if (!student) return;
      moving.push({ ...student, fromClass: cls });
      classData[cls] = classData[cls].filter((_, i) => i !== index);
    });

    classData[targetClass] = [...classData[targetClass]];
    moving.forEach((student) => {
      const { fromClass, ...clean } = student;
      // 옮겨 간 반의 마지막 번호 다음을 준다 (원래 번호를 그대로 쓰면 겹칠 수 있음)
      clean.번호 = nextNumber(classData[targetClass]);
      classData[targetClass].push(clean);
      movedStudents.add(studentKey(clean));
      const [, fromClassNum] = fromClass.split("-");
      const [, toClassNum] = targetClass.split("-");
      history.push(`(이동) ${fromClassNum}반 ${clean.성명} → ${toClassNum}반`);
    });

    persist({ classData, history, changedStudents: board.changedStudents, movedStudents });
    setSelectedStudents([]);
  }

  function handleUndo() {
    const stack = undoStackRef.current;
    if (stack.length === 0) return;
    const prevState = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setUndoAvailable(undoStackRef.current.length > 0);
    persist(prevState);
    setSelectedStudents([]);
  }

  // 반마다 이름순으로 정렬하고 번호를 1번부터 다시 매긴다. 되돌리기·변경 이력에 남는다.
  function sortBoard() {
    pushUndoSnapshot();
    const next = {
      ...board,
      classData: sortClassDataByName(board.classData),
      history: [...board.history, "(정렬) 반마다 이름순으로 번호를 1번부터 다시 매김"],
    };
    persist(next);
    setSelectedStudents([]);
    return next;
  }

  function handleSort() {
    if (!confirm("학생 이름을 기준으로 오름차순 정렬하시겠습니까?\n번호도 다시 1번부터 재부여됩니다.\n(되돌리기로 취소할 수 있습니다)")) return;
    sortBoard();
    alert("이름 기준 오름차순 정렬이 완료되었습니다.");
  }

  // 내보내기 전에 확인: 같은 반에 번호가 겹치면 이름순 재정렬을 권하고, 나이스용은 학번 빠진 학생도 알린다.
  // 내보낼 classData 를 돌려주고, 취소하면 null.
  function prepareExport({ needIds = false } = {}) {
    let classData = board.classData;
    const dups = findDuplicateNumbers(classData);
    if (dups.length > 0) {
      const lines = dups
        .slice(0, 8)
        .map((d) => `· ${d.cls.split("-")[1]}반 ${d.번호}번: ${d.names.join(", ")}`)
        .join("\n");
      const more = dups.length > 8 ? `\n… 외 ${dups.length - 8}곳` : "";
      const ok = confirm(
        `같은 반에 번호가 겹치는 학생이 있습니다.\n${lines}${more}\n\n` +
          `[확인] 반마다 이름순으로 번호를 다시 매긴 뒤 내보냅니다 (되돌리기 가능)\n[취소] 내보내지 않습니다`
      );
      if (!ok) return null;
      classData = sortBoard().classData;
    }
    if (needIds) {
      const missing = countMissingUniqueIds(classData);
      if (
        missing > 0 &&
        !confirm(
          `학번이 연결되지 않은 학생이 ${missing}명 있습니다.\n이대로 내보내면 나이스용 엑셀의 학번 칸이 비어 있습니다.\n` +
            `"파일 다시 올리기"에서 엑셀을 올리면 학번이 연결됩니다.\n\n그래도 내보낼까요?`
        )
      )
        return null;
    }
    return classData;
  }

  function handleReset() {
    if (!confirm("현재 학년 데이터를 초기화하시겠습니까?\n되돌릴 수 없습니다.")) return;
    persist(EMPTY_BOARD);
    matchingMapsRef.current = null;
    saveExcelRoster(grade, null);
    undoStackRef.current = [];
    setUndoAvailable(false);
    setSelectedStudents([]);
    setExcelLoaded(false);
    setPdfLoaded(false);
    setExcelUploadedAt(null);
    setPdfUploadedAt(null);
    setReuploading(false);
    uploadsNotifiedRef.current = false;
    alert("데이터가 초기화되었습니다.");
  }

  async function handleExportConfirmationPdf() {
    const classData = prepareExport();
    if (!classData) return;
    setBusy("PDF(확인용)를 만드는 중입니다...");
    try {
      await exportConfirmationPdf({ grade, classData, history: board.history, schoolName });
    } catch (e) {
      console.error(e);
      alert("PDF 생성 중 오류가 발생했습니다.");
    } finally {
      setBusy(null);
    }
  }

  async function handleExportPublicPdf() {
    const classData = prepareExport();
    if (!classData) return;
    setBusy("PDF(공지용)를 만드는 중입니다...");
    try {
      await exportPublicPdf({ grade, classData, schoolName });
    } catch (e) {
      console.error(e);
      alert("PDF 생성 중 오류가 발생했습니다.");
    } finally {
      setBusy(null);
    }
  }

  function handleExportExcel() {
    const classData = prepareExport({ needIds: true });
    if (classData) exportNeisExcel({ grade, classData, schoolName });
  }

  function handleBackup() {
    backupToJson({ grade, board, separationGroups, separationTeams, schoolName });
  }

  function updateSchoolName(name) {
    setSchoolName(name);
    saveSchoolName(name.trim());
  }

  function updateViewOptions(next) {
    setViewOptionsState(next);
    saveViewOptions(grade, next);
  }

  function addGroup(group) {
    const next = [...separationGroups, group];
    setSeparationGroups(next);
    if (!saveSeparationGroups(grade, next)) setSaveFailed(true);
  }
  function deleteGroup(id) {
    const next = separationGroups.filter((g) => g.id !== id);
    setSeparationGroups(next);
    if (!saveSeparationGroups(grade, next)) setSaveFailed(true);
  }
  function addTeam(team) {
    const next = [...separationTeams, team];
    setSeparationTeams(next);
    if (!saveSeparationTeams(grade, next)) setSaveFailed(true);
  }
  function deleteTeam(id) {
    const next = separationTeams.filter((t) => t.id !== id);
    setSeparationTeams(next);
    if (!saveSeparationTeams(grade, next)) setSaveFailed(true);
  }

  const violationsByClass = useMemo(
    () => calculateClassViolations(board.classData, separationGroups, separationTeams),
    [board.classData, separationGroups, separationTeams]
  );

  function showTooltip(cls, event) {
    const text = getViolationDetails(board.classData, separationGroups, separationTeams, cls);
    const rect = event.target.getBoundingClientRect();
    let top = rect.bottom + 5;
    let left = rect.left;
    let above = false;
    // 화면 아래로 넘치면 위쪽에 표시 (실제 높이는 렌더 후에나 알 수 있어 대략치로 보정)
    if (top + 60 > window.innerHeight) {
      top = rect.top - 65;
      above = true;
    }
    setTooltip({ text, top, left, above });
  }
  function hideTooltip() {
    setTooltip(null);
  }

  const validClasses = getValidClasses(board.classData);
  const hasData = validClasses.length > 0;
  const canSwap = selectedStudents.length === 2;
  const canMove = selectedStudents.length > 0;
  const showDashboard = excelLoaded && pdfLoaded && !reuploading;
  const missingIds = hasData ? countMissingUniqueIds(board.classData) : 0;

  // 이름 검색 결과: [{ cls, index, student }]
  const searchHits = [];
  if (search.trim()) {
    validClasses.forEach((cls) =>
      (board.classData[cls] || []).forEach((student, index) => {
        if (matchesSearch(student, search)) searchHits.push({ cls, index, student });
      })
    );
  }

  function jumpTo(hit) {
    document.getElementById(`pl-${hit.cls}-${hit.index}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
        <span>
          이 탭의 자료는 서버로 보내지 않고 이 브라우저에만 저장됩니다. 학년: <b>{grade}</b>{" "}
          <button onClick={onChangeGrade} className="ml-2 underline">
            학년 변경
          </button>
        </span>
        <label className="flex items-center gap-1.5">
          학교 이름
          <input
            value={schoolName}
            onChange={(e) => updateSchoolName(e.target.value)}
            placeholder="예: ○○중학교"
            className={`w-36 rounded border px-2 py-0.5 text-xs text-slate-800 ${
              schoolName.trim() ? "border-amber-200 bg-white" : "border-amber-400 bg-white ring-2 ring-amber-200"
            }`}
          />
          {!schoolName.trim() && <span className="text-amber-700">PDF·엑셀 제목에 들어갑니다</span>}
        </label>
      </div>

      {saveFailed && (
        <p className="flex items-center gap-2 rounded bg-rose-600 px-3 py-2 text-sm font-medium text-white">
          <AlertTriangle size={16} />
          브라우저 저장 공간이 부족해 마지막 작업을 저장하지 못했습니다. 창을 닫기 전에 "백업"을 꼭 받아 두세요.
        </p>
      )}

      {error && <p className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 rounded bg-white p-3 shadow-sm">
        <button
          onClick={handleSort}
          disabled={!hasData}
          className="flex items-center gap-1.5 rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
        >
          학생 재정렬
        </button>
        <button
          onClick={handleUndo}
          disabled={!undoAvailable}
          className="flex items-center gap-1.5 rounded border border-slate-200 px-3 py-1.5 text-sm text-slate-600 disabled:opacity-40"
        >
          <RotateCcw size={14} /> 되돌리기
        </button>
        <button
          onClick={handleReset}
          disabled={!hasData}
          className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-rose-600 disabled:opacity-40"
        >
          <Trash2 size={14} /> 데이터 초기화
        </button>
        <button
          onClick={() => setSeparationModalOpen(true)}
          disabled={!hasData}
          className="flex items-center gap-1.5 rounded bg-slate-700 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <AlertTriangle size={14} /> 떨어뜨릴 학생 {separationGroups.length + separationTeams.length}조
        </button>

        <span className="mx-1 h-4 w-px bg-slate-200" />

        <button
          onClick={handleSwap}
          disabled={!canSwap}
          className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <Redo2 size={14} /> 바꾸기
        </button>
        <button
          onClick={openMoveMenu}
          disabled={!canMove}
          className="flex items-center gap-1.5 rounded bg-violet-600 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          다른 반 이동
        </button>
        {moveMenuOpen && (
          <select
            autoFocus
            defaultValue=""
            onChange={(e) => handleMoveTo(e.target.value)}
            onBlur={() => setMoveMenuOpen(false)}
            className="rounded border border-violet-300 px-2 py-1.5 text-sm"
          >
            <option value="" disabled>
              이동할 반 선택
            </option>
            {validClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls.split("-")[1]}반
              </option>
            ))}
          </select>
        )}

        <div className="ml-auto flex items-center gap-3">
          {selectedStudents.length > 0 && (
            <span className="text-sm text-slate-500">선택된 학생 {selectedStudents.length}명</span>
          )}
          <label className="flex items-center gap-1.5 rounded border border-slate-200 px-2 py-1 focus-within:border-indigo-300">
            <Search size={14} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchHits[0] && jumpTo(searchHits[0])}
              disabled={!hasData}
              placeholder="학생 이름 검색"
              className="w-28 text-sm outline-none disabled:bg-transparent"
            />
            {search && (
              <button onClick={() => setSearch("")} className="text-slate-400 hover:text-slate-700" title="검색 지우기">
                <X size={13} />
              </button>
            )}
          </label>
        </div>
      </div>

      {search.trim() && hasData && (
        <div className="flex flex-wrap items-center gap-1.5 rounded bg-yellow-50 px-3 py-2 text-sm text-slate-700">
          {searchHits.length === 0 ? (
            <span className="text-slate-500">"{search}" 학생이 없습니다.</span>
          ) : (
            <>
              <span className="mr-1 text-slate-500">{searchHits.length}명:</span>
              {searchHits.slice(0, 20).map((h) => (
                <button
                  key={`${h.cls}-${h.index}`}
                  onClick={() => jumpTo(h)}
                  className="rounded bg-white px-2 py-0.5 text-xs shadow-sm ring-1 ring-yellow-300 hover:bg-yellow-100"
                >
                  {h.cls.split("-")[1]}반 {h.student.번호}번 {h.student.성명}
                  {h.student.이전학적반 && <span className="text-slate-400"> (이전 {h.student.이전학적반}반)</span>}
                </button>
              ))}
              {searchHits.length > 20 && <span className="text-xs text-slate-400">… 외 {searchHits.length - 20}명</span>}
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded bg-white p-3 shadow-sm">
        <button
          onClick={() => setReuploading(true)}
          disabled={!hasData || reuploading || !!busy}
          className="flex items-center gap-1.5 rounded border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-40"
        >
          <FileUp size={14} /> 파일 다시 올리기
        </button>
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <button
          onClick={handleExportConfirmationPdf}
          disabled={!hasData || busy}
          className="flex items-center gap-1.5 rounded bg-red-600 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <FileDown size={14} /> PDF(확인용)
        </button>
        <button
          onClick={handleExportPublicPdf}
          disabled={!hasData || busy}
          className="flex items-center gap-1.5 rounded bg-orange-500 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <Megaphone size={14} /> PDF(공지용)
        </button>
        <button
          onClick={handleExportExcel}
          disabled={!hasData}
          className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <Download size={14} /> 엑셀(나이스용)
        </button>
        <button
          onClick={handleBackup}
          disabled={!hasData}
          className="flex items-center gap-1.5 rounded bg-teal-600 px-3 py-1.5 text-sm font-medium text-white disabled:bg-slate-200 disabled:text-slate-400"
        >
          <Save size={14} /> 백업
        </button>
        <button
          onClick={() => {
            alert("백업한 json파일을 업로드 해 주세요.");
            restoreInputRef.current?.click();
          }}
          className="flex items-center gap-1.5 rounded border border-teal-600 px-3 py-1.5 text-sm font-medium text-teal-700"
        >
          <Upload size={14} /> 복원
        </button>
        <input
          ref={restoreInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleRestoreFile(file);
            e.target.value = "";
          }}
        />
        <button
          onClick={() => setSampleModalOpen(true)}
          className="ml-auto text-sm text-slate-500 underline hover:text-slate-700"
        >
          📄 샘플 파일
        </button>
      </div>

      {showDashboard && missingIds > 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle size={15} />
          학번이 연결되지 않은 학생이 {missingIds}명 있습니다. 나이스용 엑셀에서 학번 칸이 비게 됩니다.
          <button onClick={() => setReuploading(true)} className="font-medium underline">
            엑셀 다시 올리기
          </button>
        </p>
      )}

      {!showDashboard ? (
        <UploadPanel
          excelLoaded={excelLoaded}
          pdfLoaded={pdfLoaded}
          excelUploadedAt={excelUploadedAt}
          pdfUploadedAt={pdfUploadedAt}
          busy={busy}
          onExcelFile={handleExcelFile}
          onPdfFile={handlePdfFile}
          onOpenSampleModal={() => setSampleModalOpen(true)}
          reuploading={reuploading}
          onBack={reuploading ? () => setReuploading(false) : null}
        />
      ) : (
        <>
          <ViewOptionsBar viewOptions={viewOptions} onChange={updateViewOptions} />

          {viewOptions.showStats && (
            <StatsTable
              classData={board.classData}
              violationsByClass={violationsByClass}
              onShowTooltip={showTooltip}
              onHideTooltip={hideTooltip}
            />
          )}

          <ClassBoard
            classData={board.classData}
            viewOptions={viewOptions}
            selectedStudents={selectedStudents}
            changedStudents={board.changedStudents}
            movedStudents={board.movedStudents}
            search={search}
            onSelect={handleSelect}
            onMemoChange={handleMemoChange}
            onSwap={handleSwap}
            onMove={openMoveMenu}
            onUndo={handleUndo}
            canSwap={canSwap}
            canMove={canMove}
            canUndo={undoAvailable}
          />

          <div className="rounded bg-white p-3 shadow-sm">
            <h3 className="mb-2 text-sm font-semibold text-slate-700">변경 이력</h3>
            {board.history.length === 0 ? (
              <p className="text-xs text-slate-400">아직 변경 내역이 없습니다.</p>
            ) : (
              <ul className="space-y-1 text-xs text-slate-600">
                {board.history.map((entry, i) => (
                  <li key={i}>{entry}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <SeparationModal
        open={separationModalOpen}
        onClose={() => setSeparationModalOpen(false)}
        classData={board.classData}
        groups={separationGroups}
        onAddGroup={addGroup}
        onDeleteGroup={deleteGroup}
        teams={separationTeams}
        onAddTeam={addTeam}
        onDeleteTeam={deleteTeam}
      />

      {tooltip && (
        <div
          className="fixed z-[70] max-w-xs whitespace-pre-line rounded bg-slate-900 px-3 py-2 text-xs text-white shadow-lg"
          style={{ top: tooltip.top, left: tooltip.left }}
        >
          {tooltip.text}
        </div>
      )}

      {sampleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setSampleModalOpen(false)}
        >
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">샘플 파일 다운로드</h3>
              <button onClick={() => setSampleModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-500">원하는 형식을 선택하세요</p>
            <div className="flex gap-2">
              <a
                href="/placement/sample.xlsx"
                download
                className="flex-1 rounded border border-slate-200 py-2 text-center text-sm text-slate-700 hover:bg-slate-50"
              >
                엑셀 샘플 파일
              </a>
              <a
                href="/placement/sample.pdf"
                download
                className="flex-1 rounded border border-slate-200 py-2 text-center text-sm text-slate-700 hover:bg-slate-50"
              >
                PDF 샘플 파일
              </a>
            </div>
            <button
              onClick={handleApplySample}
              className="mt-3 w-full rounded bg-yellow-400 py-2 text-sm font-semibold text-slate-900"
            >
              샘플 바로 적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
