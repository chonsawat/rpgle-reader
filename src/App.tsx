import { useState, useEffect, useMemo, useCallback } from "react";
import type { ChangeEvent } from "react";
import { safeSubstrRune } from "./utils/rpgle";
import { styles } from "./styles";
import type {
  CallMap,
  IndexedLineInfo,
  LineInfo,
  MainFlowEntry,
  PopupLine,
  SelectedLine,
} from "./types/rpgle";
import FileUpload from "./components/FileUpload";
import FileViewer from "./components/FileViewer";
import ScopePopup from "./components/ScopePopup";
import SearchPopup from "./components/SearchPopup";
import HelperPanel from "./components/HelperPanel";
import FabGroup from "./components/FabGroup";
import OutlinePanel from "./components/OutlinePanel";
import DmlPanel from "./components/DmlPanel";
import CallHierarchyPanel from "./components/CallHierarchyPanel";
import "./App.css";

interface OperatorKind {
  marker: boolean;
  isOpenMarker: boolean;
  isCloseMarker: boolean;
  scopeDelta: -1 | 0 | 1;
}

interface PopupRange {
  start: number;
  end: number;
  endsrSrName: string;
}

function randomHslColor(): string {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 70%, 45%)`;
}

/** ส่งคืนสีพื้นหลัง RGBA ตาม colorScope (scope 0 → ไม่มีสี) */
function scopeBackground(colorScope: number): string {
  if (colorScope === 0) return "";
  const grey = 255 - ((colorScope % 17) + 1) * 15;
  const blue = 250 - Math.floor(colorScope / 17) * 50;
  return `rgba(${grey}, ${grey}, ${blue}, 0.6)`;
}

/** ตรวจสอบ prefix ของ operator โดยไม่สนใจตัวอักษรตามหลัง */
function opIs(operator: string, ...keywords: string[]): boolean {
  return keywords.some((kw) => safeSubstrRune(operator, 0, kw.length) === kw);
}

/**
 * จำแนกประเภทของ operator และส่งคืน descriptor ที่บอกว่า scope เปลี่ยนอย่างไร
 * scopeDelta: +1 = เปิด scope, -1 = ปิด scope, 0 = ไม่เปลี่ยน
 */
function classifyOperator(operator: string): OperatorKind {
  if (opIs(operator, "IF", "DO", "FOR", "MONITOR", "SELECT"))
    return { marker: true, isOpenMarker: true, isCloseMarker: false, scopeDelta: +1 };
  if (opIs(operator, "END") && !opIs(operator, "ENDSR", "ENDCS"))
    return { marker: true, isOpenMarker: false, isCloseMarker: true, scopeDelta: -1 };
  if (opIs(operator, "ELSE", "WHEN", "OTHER"))
    return { marker: true, isOpenMarker: false, isCloseMarker: false, scopeDelta: 0 };
  return { marker: false, isOpenMarker: false, isCloseMarker: false, scopeDelta: 0 };
}

// ---------------------------------------------------------------------------
// Per-line parsing
// ---------------------------------------------------------------------------
function parseLines(fileText: string): LineInfo[] {
  const lines = fileText ? fileText.split("\n") : [];
  let scope = 0;
  let subRoutineName = "";
  let subRoutineColor = "";
  let subRoutineEndColor = ""; // held for one line so the ENDSR row gets its colour

  return lines.map((rawLine): LineInfo => {
    const text = rawLine.toUpperCase();
    let marker = false;
    let isOpenMarker = false;
    let isCloseMarker = false;
    let colorScope = scope;

    const isLongEnough = text.length > 25 && text.length > 6;
    const isComment = safeSubstrRune(text, 6, 1) === "*";

    let operator = "";
    if (isLongEnough && !isComment) {
      operator = safeSubstrRune(text, 25, 10).trim();
      const kind = classifyOperator(operator);

      marker = kind.marker;
      isOpenMarker = kind.isOpenMarker;
      isCloseMarker = kind.isCloseMarker;

      if (kind.scopeDelta === +1) { scope += 1; colorScope = scope; }   // open: colorScope snaps to new (deeper) scope
      if (kind.scopeDelta === -1) { colorScope = scope; scope -= 1; }   // close: colorScope stays at pre-decrement scope

      if (opIs(operator, "BEGSR")) {
        subRoutineName = safeSubstrRune(text, 11, 10).trim();
        subRoutineColor = randomHslColor();
      }

      if (opIs(operator, "ENDSR")) {
        subRoutineEndColor = subRoutineColor;
        subRoutineName = "";
        subRoutineColor = "";
      }
    }

    // The ENDSR row inherits the subroutine colour for its left bar; then it is cleared.
    const lineSubRoutineColor = subRoutineColor || subRoutineEndColor;
    subRoutineEndColor = "";

    return {
      text,
      colorScope,
      backgroundColor: scopeBackground(colorScope),
      marker,
      isOpenMarker,
      isCloseMarker,
      subRoutineName,
      subRoutineColor: lineSubRoutineColor,
      operator,
    };
  });
}

// ---------------------------------------------------------------------------
// Popup block selection
// ---------------------------------------------------------------------------

/**
 * ส่งคืน index start/end ของ block ที่จะแสดงใน popup
 *
 * Case A (colorScope > 0)      — เดินหา isOpenMarker/isCloseMarker ที่ colorScope === base
 * Case B (scope 0, inside SR)  — จำกัดในช่วง BEGSR…ENDSR
 * Case C (scope 0, Main)       — เดินออกตราบที่ไม่เข้า subroutine อื่น
 */
function getPopupRange(lineInfo: LineInfo[], clickedIndex: number): PopupRange {
  const clicked = lineInfo[clickedIndex];
  const base = Math.max(0, clicked.colorScope);
  let start = clickedIndex;
  let end = clickedIndex;

  // Detect ENDSR: subRoutineName is cleared but subRoutineColor is still set
  const isEndsrLine =
    clicked.subRoutineName === "" &&
    clicked.subRoutineColor !== "" &&
    clickedIndex > 0 &&
    lineInfo[clickedIndex - 1].subRoutineName !== "";

  const endsrSrName = isEndsrLine
    ? lineInfo[clickedIndex - 1].subRoutineName
    : "";

  if (base > 0) {
    // Case A — walk to the nearest open/close boundary at exactly colorScope === base.
    // If the clicked line itself is the opener/closer, it is already the boundary — don't walk past it.
    if (!clicked.isOpenMarker) {
      while (start > 0) {
        const prev = lineInfo[start - 1];
        if (prev.colorScope < base) break;          // stepped outside the enclosing block
        if (prev.colorScope === base && prev.isOpenMarker) { start--; break; } // found this block's opener
        start--;
      }
    }
    if (!clicked.isCloseMarker) {
      while (end < lineInfo.length - 1) {
        const next = lineInfo[end + 1];
        if (next.colorScope < base) break;          // stepped outside the enclosing block
        if (next.colorScope === base && next.isCloseMarker) { end++; break; } // found this block's closer
        end++;
      }
    }
  } else if (clicked.subRoutineName !== "" || isEndsrLine) {
    // Case B
    const srTarget = clicked.subRoutineName || endsrSrName;
    while (start > 0 && lineInfo[start - 1].subRoutineName === srTarget) start--;
    while (
      end < lineInfo.length - 1 &&
      (lineInfo[end + 1].subRoutineName === srTarget ||
        (lineInfo[end].subRoutineName === srTarget &&
          lineInfo[end + 1].subRoutineColor !== ""))
    ) end++;
  } else {
    // Case C — Main scope; include higher-DBG lines nested inside Main
    const notInSubroutine = (i: number): boolean =>
      lineInfo[i].subRoutineName === "" && lineInfo[i].subRoutineColor === "";
    while (start > 0 && notInSubroutine(start - 1)) start--;
    while (end < lineInfo.length - 1 && notInSubroutine(end + 1)) end++;
  }

  return { start, end, endsrSrName };
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  const [fileText, setFileText] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [selectedLine, setSelectedLine] = useState<SelectedLine | null>(null); // { index } | null
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [altHeld, setAltHeld] = useState<boolean>(false);
  const [showOutline, setShowOutline] = useState<boolean>(true);
  const [showDmlFilter, setShowDmlFilter] = useState<boolean>(true);
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [showCallHierarchy, setShowCallHierarchy] = useState<boolean>(true);
  const [showHelper, setShowHelper] = useState<boolean>(false);
  const [showSearch, setShowSearch] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [callSearchQuery, setCallSearchQuery] = useState<string>("");

  // ---- parsed line data ----
  const lineInfo = useMemo<LineInfo[]>(() => parseLines(fileText), [fileText]);

  // ---- subroutine index สำหรับ Outline panel ----
  const subroutineIndex = useMemo<IndexedLineInfo[]>(
    () => lineInfo
      .map((info, i) => ({ ...info, lineIndex: i }))
      .filter((info) => info.operator === "BEGSR"),
    [lineInfo]
  );

  // ---- DML lines สำหรับ Smart Search panel ----
  const dmlLines = useMemo<IndexedLineInfo[]>(
    () => lineInfo
      .map((info, i) => ({ ...info, lineIndex: i }))
      .filter((info) => /^(WRITE|UPDATE|DELETE)/.test(info.operator)),
    [lineInfo]
  );

  // ---- call map สำหรับ Call Hierarchy panel ----
  const callMap = useMemo<CallMap>(() => {
    const map: CallMap = {};
    // เริ่มต้น map ด้วยทุก SR ที่พบ
    subroutineIndex.forEach((info) => { map[info.subRoutineName] = []; });
    lineInfo.forEach((info) => {
      if (info.subRoutineName && /^EXSR/.test(info.operator)) {
        const target = safeSubstrRune(info.text, 35, 10).trim();
        if (target && !map[info.subRoutineName].includes(target)) {
          map[info.subRoutineName].push(target);
        }
      }
    });
    return map;
  }, [lineInfo, subroutineIndex]);

  // ---- main flow สำหรับ Outline panel (EXSR calls จาก Main scope) ----
  const mainFlow = useMemo<MainFlowEntry[]>(
    () => lineInfo
      .map((info, i) => ({ ...info, lineIndex: i }))
      .filter((info) => info.subRoutineName === "" && /^EXSR/.test(info.operator))
      .map((info) => {
        const calleeName = safeSubstrRune(info.text, 35, 10).trim();
        return { lineIndex: info.lineIndex, calleeName, children: callMap[calleeName] ?? [] };
      }),
    [lineInfo, callMap]
  );

  // ---- popup block ----
  let popupLines: PopupLine[] = [];
  let popupBase = 0;

  if (selectedLine && lineInfo[selectedLine.index]) {
    const { start, end, endsrSrName } = getPopupRange(lineInfo, selectedLine.index);
    const clicked = lineInfo[selectedLine.index];

    popupBase = Math.max(0, clicked.colorScope);
    popupLines = lineInfo.slice(start, end + 1).map((info, i): PopupLine => ({
      ...info,
      index: start + i,
      popupColorScope: clicked.colorScope,
      popupSubRoutine: clicked.subRoutineName || endsrSrName,
    }));
  }

  const clearAll = useCallback(() => {
    setFileText("");
    setFileName("");
    setError("");
    setSelectedLine(null);
    setHighlightedLine(null);
    setShowOutline(true);
    setShowDmlFilter(true);
    setShowRuler(false);
    setShowCallHierarchy(true);
    setShowHelper(false);
    setShowSearch(false);
    setSearchQuery("");
    setCallSearchQuery("");
  }, []);

  // ---- keyboard / scroll effects ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedLine(null);
        setShowSearch(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && fileText) {
        e.preventDefault();
        setShowSearch(true);
      }
      if (e.key === "Alt") setAltHeld(true);
      const target = e.target as HTMLElement | null;
      const isEditable =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        Boolean(target?.isContentEditable);
      if (e.key === "Delete" && fileText && !isEditable) clearAll();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") setAltHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [fileText, clearAll]);

  useEffect(() => {
    document.body.style.overflow = selectedLine || showSearch ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [selectedLine, showSearch]);

  // ---- handlers ----
  const toggleLine = (index: number) =>
    setSelectedLine((prev) => (prev?.index === index ? null : { index }));

  const toggleHighlight = (index: number) =>
    setHighlightedLine((prev) => (prev === index ? null : index));

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    clearAll();
    if (!file) return;

    const allowed = /(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i;
    if (!allowed.test(file.name)) {
      setError("Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle, .sqlrpgle)");
      return;
    }

    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev: ProgressEvent<FileReader>) => {
      if (typeof ev.target?.result === "string") {
        setFileText(ev.target.result);
      }
    };
    reader.onerror = () => setError("Error reading file. Please try again.");
    reader.readAsText(file);
  };

  // ---- render ----
  return (
    <div style={styles.container}>
      {!fileText && (
        <header style={styles.header}>
          <h1 style={styles.title}>React File Text Viewer</h1>
          <p style={styles.subtitle}>Upload any plain text file to view its contents instantly.</p>
        </header>
      )}

      <main style={styles.main}>
        {!fileText && (
          <FileUpload fileName={fileName} onFileUpload={handleFileUpload} />
        )}

        {error && <div style={styles.errorBox}>{error}</div>}

        {fileText && (
          <FileViewer
            lineInfo={lineInfo}
            highlightedLine={highlightedLine}
            showRuler={showRuler}
            altHeld={altHeld}
            onClear={clearAll}
            onToggleLine={toggleLine}
            onToggleHighlight={toggleHighlight}
          />
        )}
      </main>

      {selectedLine && (
        <ScopePopup
          popupBase={popupBase}
          popupLines={popupLines}
          highlightedLine={highlightedLine}
          onClose={() => setSelectedLine(null)}
        />
      )}

      {showSearch && fileText && (
        <SearchPopup
          lineInfo={lineInfo}
          query={searchQuery}
          mode="all"
          highlightedLine={highlightedLine}
          onQueryChange={setSearchQuery}
          onSelectLine={toggleHighlight}
          onClose={() => setShowSearch(false)}
        />
      )}

      {showHelper && (
        <HelperPanel onClose={() => setShowHelper(false)} />
      )}

      <FabGroup
        hasFile={Boolean(fileText)}
        showHelper={showHelper}
        showSearch={showSearch}
        showRuler={showRuler}
        showDmlFilter={showDmlFilter}
        showOutline={showOutline}
        showCallHierarchy={showCallHierarchy}
        onToggleHelper={() => setShowHelper((v) => !v)}
        onToggleSearch={() => setShowSearch((v) => !v)}
        onToggleRuler={() => setShowRuler((v) => !v)}
        onToggleDmlFilter={() => setShowDmlFilter((v) => !v)}
        onToggleOutline={() => setShowOutline((v) => !v)}
        onToggleCallHierarchy={() => setShowCallHierarchy((v) => !v)}
      />

      {showOutline && fileText && (
        <OutlinePanel
          lineInfo={lineInfo}
          highlightedLine={highlightedLine}
          mainFlow={mainFlow}
          callMap={callMap}
          subroutineIndex={subroutineIndex}
          onToggleHighlight={toggleHighlight}
        />
      )}

      {showDmlFilter && fileText && (
        <DmlPanel
          dmlLines={dmlLines}
          onToggleHighlight={toggleHighlight}
        />
      )}

      {showCallHierarchy && fileText && (
        <CallHierarchyPanel
          fileName={fileName}
          subroutineIndex={subroutineIndex}
          callMap={callMap}
          searchQuery={callSearchQuery}
          onSearchQueryChange={setCallSearchQuery}
          onToggleHighlight={toggleHighlight}
        />
      )}
    </div>
  );
}
