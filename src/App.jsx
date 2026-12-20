import React, { useState, useEffect, useMemo } from "react";
import { safeSubstrRune } from "./utils/rpgle";
import './App.css'

const MARKER_COLOR = "#db2373";

// Thai keyboard equivalents of "r"/"R" that trigger the scope-block popup
const POPUP_KEYS = new Set(["r", "R", "พ", "ฑ"]);

function randomHslColor() {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 70%, 45%)`;
}

/** ส่งคืนสีพื้นหลัง RGBA ตาม colorScope (scope 0 → ไม่มีสี) */
function scopeBackground(colorScope) {
  if (colorScope === 0) return "";
  const grey = 255 - ((colorScope % 17) + 1) * 15;
  const blue = 250 - Math.floor(colorScope / 17) * 50;
  return `rgba(${grey}, ${grey}, ${blue}, 0.6)`;
}

/** ตรวจสอบ prefix ของ operator โดยไม่สนใจตัวอักษรตามหลัง */
function opIs(operator, ...keywords) {
  return keywords.some((kw) => safeSubstrRune(operator, 0, kw.length) === kw);
}

/**
 * จำแนกประเภทของ operator และส่งคืน descriptor ที่บอกว่า scope เปลี่ยนอย่างไร
 * scopeDelta: +1 = เปิด scope, -1 = ปิด scope, 0 = ไม่เปลี่ยน
 */
function classifyOperator(operator) {
  if (opIs(operator, "IF", "DO", "FOR", "MONITOR", "SELECT"))
    return { marker: true, isOpenMarker: true,  isCloseMarker: false, scopeDelta: +1 };
  if (opIs(operator, "END") && !opIs(operator, "ENDSR", "ENDCS"))
    return { marker: true, isOpenMarker: false, isCloseMarker: true,  scopeDelta: -1 };
  if (opIs(operator, "ELSE", "WHEN", "OTHER"))
    return { marker: true, isOpenMarker: false, isCloseMarker: false, scopeDelta:  0 };
  return           { marker: false, isOpenMarker: false, isCloseMarker: false, scopeDelta:  0 };
}

// ---------------------------------------------------------------------------
// Per-line parsing
// ---------------------------------------------------------------------------
function parseLines(fileText) {
  const lines = fileText ? fileText.split("\n") : [];
  let scope = 0;
  let subRoutineName = "";
  let subRoutineColor = "";
  let subRoutineEndColor = ""; // held for one line so the ENDSR row gets its colour

  return lines.map((rawLine) => {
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

      marker        = kind.marker;
      isOpenMarker  = kind.isOpenMarker;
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
function getPopupRange(lineInfo, clickedIndex) {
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
    const notInSubroutine = (i) =>
      lineInfo[i].subRoutineName === "" && lineInfo[i].subRoutineColor === "";
    while (start > 0 && notInSubroutine(start - 1)) start--;
    while (end < lineInfo.length - 1 && notInSubroutine(end + 1)) end++;
  }

  return { start, end, endsrSrName };
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** แถบสีซ้ายสำหรับแสดง subroutine */
function SubroutineBar({ color }) {
  return (
    <div
      className="subroutineMarker"
      style={{
        ...styles.subRoutineBar,
        backgroundColor: color || "transparent",
        borderRadius: color ? "0px" : "50%",
      }}
    />
  );
}

/** จุดกลมแสดง marker (IF/ELSE/END เป็นต้น) */
function MarkerDot({ visible, color = MARKER_COLOR, style: extraStyle, onClick }) {
  return (
    <div
      className="markerDot"
      onClick={onClick}
      style={{
        ...styles.markerDot,
        backgroundColor: visible ? color : "transparent",
        cursor: onClick ? "pointer" : "default",
        ...extraStyle,
      }}
    />
  );
}

/** Highlight bar shown on the right side of a selected line */
function HighlightSelected({ visible, color = MARKER_COLOR }) {
  return (
    <div
      style={{
        ...styles.subRoutineBar,
        backgroundColor: visible ? color : "transparent",
        borderRadius: visible ? "0px" : "50%",
        marginLeft: "auto",
        marginRight: "0.25rem",
      }}
    />
  );
}

/** DBGxxx badge + line text, ใช้ร่วมกันทั้ง main list และ popup */
function LineContent({ colorScope, text, marker, pre, backgroundColor }) {
  const bold = { fontWeight: marker ? "bold" : "normal" };
  const preStyle = pre || styles.textArea;
  return (
    <>
      <pre style={{ ...preStyle, ...bold, padding: "2px", paddingLeft: "4px", paddingRight: "4px", borderRadius: "6px", backgroundColor }}>
        DBG{String(colorScope).padStart(3, "0")}
      </pre>
      <pre style={{ ...preStyle, ...bold, flex: 1, width: "100%", height: "100%", backgroundColor, marginLeft: "1rem", paddingLeft: "0.5rem", paddingTop: "2px", paddingBottom: "2px", marginRight: "0.5rem" }}>
        {text}
      </pre>
    </>
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  const [fileText, setFileText] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [selectedLine, setSelectedLine] = useState(null); // { index } | null
  const [highlightedLine, setHighlightedLine] = useState(null);
  const [altHeld, setAltHeld] = useState(false);
  const [showOutline, setShowOutline] = useState(true);
  const [showDmlFilter, setShowDmlFilter] = useState(true);
  const [showRuler, setShowRuler] = useState(false);
  const [showCallHierarchy, setShowCallHierarchy] = useState(true);
  const [showHelper, setShowHelper] = useState(false);

  // ---- parsed line data ----
  const lineInfo = useMemo(() => parseLines(fileText), [fileText]);

  // ---- subroutine index สำหรับ Outline panel ----
  const subroutineIndex = useMemo(
    () => lineInfo
      .map((info, i) => ({ ...info, lineIndex: i }))
      .filter((info) => info.operator === "BEGSR"),
    [lineInfo]
  );

  // ---- DML lines สำหรับ Smart Search panel ----
  const dmlLines = useMemo(
    () => lineInfo
      .map((info, i) => ({ ...info, lineIndex: i }))
      .filter((info) => /^(WRITE|UPDATE|DELETE)/.test(info.operator)),
    [lineInfo]
  );

  // ---- call map สำหรับ Call Hierarchy panel ----
  const callMap = useMemo(() => {
    const map = {};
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
  const mainFlow = useMemo(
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
  let popupLines = [];
  let popupBase = 0;

  if (selectedLine && lineInfo[selectedLine.index]) {
    const { start, end, endsrSrName } = getPopupRange(lineInfo, selectedLine.index);
    const clicked = lineInfo[selectedLine.index];

    popupBase = Math.max(0, clicked.colorScope);
    popupLines = lineInfo.slice(start, end + 1).map((info, i) => ({
      ...info,
      index: start + i,
      popupColorScope: clicked.colorScope,
      popupSubRoutine: clicked.subRoutineName || endsrSrName,
    }));
  }

  // ---- keyboard / scroll effects ----
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedLine(null);
      if (e.key === "Alt") setAltHeld(true);
    };
    const onKeyUp = (e) => {
      if (e.key === "Alt") setAltHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = selectedLine ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [selectedLine]);

  // ---- handlers ----
  const toggleLine = (index) =>
    setSelectedLine((prev) => (prev?.index === index ? null : { index }));

  const toggleHighlight = (index) =>
    setHighlightedLine((prev) => (prev === index ? null : index));

  const clearAll = () => {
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
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    clearAll();
    if (!file) return;

    const allowed = /(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i;
    if (!allowed.test(file.name)) {
      setError("Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle, .sqlrpgle)");
      return;
    }

    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => setFileText(ev.target.result);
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

        {/* Upload area */}
        {!fileText && (
          <div style={styles.uploadArea}>
            <label htmlFor="file-picker" style={styles.uploadButton}>
              Choose Text File
            </label>
            <input
              id="file-picker"
              type="file"
              accept=".txt,.md,.json,.csv,.log,.rpgle,.sqlrpgle"
              onChange={handleFileUpload}
              style={styles.hiddenInput}
            />
            {fileName && <span style={styles.fileName}>📄 {fileName}</span>}
          </div>
        )}

        {error && <div style={styles.errorBox}>{error}</div>}

        {/* File contents list */}
        {fileText && (
          <div style={styles.displayContainer}>

            <div style={styles.displayHeader}>
              <span>File Contents</span>
              <button onClick={clearAll} style={styles.clearButton}>Clear</button>
            </div>

            {lineInfo.map(({ text, colorScope, backgroundColor, marker, subRoutineColor }, index) => {
              const isHighlighted = highlightedLine === index;
              return (
                <React.Fragment key={index}>
                {/* แสดง ruler เหนือบรรทัดที่ถูก highlight เมื่อเปิด Ruler */}
                {showRuler && isHighlighted && (
                  <div style={{ ...styles.lineRow, backgroundColor: "#f0f4ff", borderBottom: "1px solid #c8d8ff", overflowX: "auto" }}>
                    <div style={{ width: "5px", flexShrink: 0 }} />
                    <div style={{ width: "10px", marginLeft: "1rem", flexShrink: 0 }} />
                    {/* ghost DBG label — invisible แต่ขนาดเท่ากัน เพื่อ align */}
                    <pre style={{ ...styles.textArea, padding: "2px", paddingLeft: "4px", paddingRight: "4px", borderRadius: "6px", visibility: "hidden", flexShrink: 0 }}>DBG000</pre>
                    {/* ruler text — ใช้ style เดียวกับ text pre ใน LineContent */}
                    <pre style={{ ...styles.textArea, flex: 1, width: "100%", height: "100%", marginLeft: "1rem", paddingLeft: "0.5rem", paddingTop: "2px", paddingBottom: "2px", marginRight: "0.5rem", whiteSpace: "pre", color: "#3b5bdb" }}>
                      {/* {"1----+----2----+----3----+----4----+----5----+----6----+----7----+----8----+----9----+---10----+---11--"}{"\n"} */}
                      {"     CL0N01Factor1+++++++Opcode(E)+Factor2+++++++Result++++++++Len++D+HiLoEq....Comments"}
                    </pre>
                  </div>
                )}
                <div
                  data-line-index={index}
                  tabIndex={0}
                  onClick={(e) => {
                    if (e.altKey) { toggleLine(index); }
                    if (e.button === 0 &&
                      !e.ctrlKey &&
                      !e.shiftKey &&
                      !e.altKey &&
                      !e.metaKey) { toggleHighlight(index); }
                  }}
                  onKeyDown={(e) => { if (POPUP_KEYS.has(e.key)) toggleLine(index); }}
                  title="Click to highlight · Alt+Click (or press r) to open scope block"
                  className="line-row"
                  style={{
                    ...styles.lineRow,
                    cursor: altHeld ? "pointer" : "default",
                  }}
                >
                  <SubroutineBar color={subRoutineColor} />
                  <MarkerDot
                    visible={marker}
                    style={{ marginLeft: "1rem" }}
                    onClick={marker ? (e) => { e.stopPropagation(); toggleLine(index); } : undefined}
                  />
                  <LineContent
                    colorScope={colorScope}
                    text={text}
                    marker={marker}
                    backgroundColor={backgroundColor}
                  />
                  <HighlightSelected visible={isHighlighted} />
                </div>
                </React.Fragment>
              );
            })}

          </div>
        )
        }

      </main >

      {/* Scope-block popup */}
      {
        selectedLine && (
          <div style={styles.overlay} onClick={() => setSelectedLine(null)}>
            <div style={styles.popup} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>

              <div style={styles.popupHeader}>
                <span>
                  DBG{String(popupBase).padStart(3, "0")} or higher
                  {" · "}{popupLines.length} line{popupLines.length !== 1 ? "s" : ""}
                  {" | "}{popupLines[0]?.popupSubRoutine || "Main"}
                </span>
                <button onClick={() => setSelectedLine(null)} style={styles.popupClose} aria-label="Close">
                  ✕
                </button>
              </div>

              <div style={styles.popupContent}>
                {popupLines.map((line) => {
                  const markerColor = line.popupColorScope === line.colorScope
                    ? MARKER_COLOR
                    : "transparent";
                  return (
                    <div key={line.index} style={styles.popupRow} className="popupRow">
                      <SubroutineBar color={line.subRoutineColor} />
                      <MarkerDot visible={line.marker} color={markerColor} />
                      <LineContent
                        colorScope={line.colorScope}
                        text={line.text}
                        marker={line.marker}
                        pre={styles.popupPre}
                        backgroundColor={line.backgroundColor}
                      />
                      <HighlightSelected visible={highlightedLine === line.index} />
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
        )
      }

      {/* Helper panel — shortcuts for scope-block popup */}
      {showHelper && (
        <div style={styles.helperOverlay} onClick={() => setShowHelper(false)}>
          <div style={styles.helperPanel} onClick={(e) => e.stopPropagation()}>
            <div style={{ ...styles.outlinePanelHeader, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Keyboard Shortcuts</span>
              <button onClick={() => setShowHelper(false)} style={styles.popupClose} aria-label="Close">✕</button>
            </div>
            <div style={{ overflow: "auto", height: "calc(50vh - 2.5rem)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                <tbody>
                  {[
                    ["Alt + Click", "Open scope-block popup"],
                    ["r / R", "Open popup on focused line"],
                    ["พ / ฑ", "Open popup (Thai keyboard)"],
                    ["Click marker dot", "Open popup on that line"],
                    ["Escape", "Close popup"],
                    ["Click overlay", "Close popup"],
                    ["Click ✕", "Close popup"],
                    ["Click line", "Highlight line"],
                    ["Click same line", "Remove highlight"],
                  ].map(([key, desc]) => (
                    <tr key={key} style={{ borderBottom: "1px solid #f0f0f0" }}>
                      <td style={{ padding: "0.5rem 1rem", fontFamily: "monospace", color: "#3b5bdb", whiteSpace: "nowrap", fontWeight: "600" }}>{key}</td>
                      <td style={{ padding: "0.5rem 1rem", color: "#444" }}>{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* FAB group — Outline / DML / Ruler toggles ที่ bottom-left */}
      <div style={styles.fabGroup}>
        <button
          onClick={() => setShowHelper((v) => !v)}
          style={{ ...styles.fabButton, ...(showHelper ? styles.fabButtonActive : {}) }}
          title="Show keyboard shortcuts"
        >
          Help
        </button>
        {fileText && (
          <>
            <button
              onClick={() => setShowRuler((v) => !v)}
              style={{ ...styles.fabButton, ...(showRuler ? styles.fabButtonActive : {}) }}
              title="Toggle column ruler"
            >
              Ruler
            </button>
            <button
              onClick={() => setShowDmlFilter((v) => !v)}
              style={{ ...styles.fabButton, ...(showDmlFilter ? styles.fabButtonActive : {}) }}
              title="Toggle DML filter"
            >
              DML
            </button>
            <button
              onClick={() => setShowOutline((v) => !v)}
              style={{ ...styles.fabButton, ...(showOutline ? styles.fabButtonActive : {}) }}
              title="Toggle outline panel"
            >
              Outline
            </button>
            <button
              onClick={() => setShowCallHierarchy((v) => !v)}
              style={{ ...styles.fabButton, ...(showCallHierarchy ? styles.fabButtonActive : {}) }}
              title="Toggle call hierarchy"
            >
              Calls
            </button>
          </>
        )}
      </div>

      {/* Outline / Program Flow Tree panel */}
      {showOutline && fileText && (() => {
        // ตรวจว่า srName อยู่ใน subtree ของ rootSr ใน callMap หรือไม่ (cycle-safe)
        const srIsDescendant = (target, rootSr, visited = new Set()) => {
          if (visited.has(rootSr)) return false;
          visited.add(rootSr);
          const callees = callMap[rootSr] ?? [];
          if (callees.includes(target)) return true;
          return callees.some((c) => srIsDescendant(target, c, visited));
        };

        // render ต้นไม้ EXSR แบบ recursive ให้ depth ใดก็ได้
        const renderCallTree = (srName, depth, activePath, visited = new Set()) => {
          if (visited.has(srName)) return null;
          visited.add(srName);
          const callees = callMap[srName] ?? [];
          if (callees.length === 0) return null;
          return callees.map((callee) => {
            const calleeInfo = subroutineIndex.find((s) => s.subRoutineName === callee);
            const isOnPath = activePath.includes(callee);
            const indent = depth * 1.5;
            const childStyle = isOnPath
              ? { ...styles.outlineItem, paddingLeft: `${indent}rem`, fontSize: "0.8rem", fontWeight: "700", color: MARKER_COLOR, borderLeft: `3px solid ${MARKER_COLOR}` }
              : { ...styles.outlineItem, paddingLeft: `${indent}rem`, color: "#57606a", fontSize: "0.8rem" };
            return (
              <div key={`${srName}-${callee}-${depth}`}>
                <button
                  style={childStyle}
                  onClick={() => {
                    if (calleeInfo) {
                      const el = document.querySelector(`[data-line-index="${calleeInfo.lineIndex}"]`);
                      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                      toggleHighlight(calleeInfo.lineIndex);
                    }
                  }}
                >
                  {"↳ " + callee}
                </button>
                {renderCallTree(callee, depth + 1, activePath, new Set(visited))}
              </div>
            );
          });
        };

        // คำนวณ active path: ชุด SR names ที่เป็น ancestor ของ activeSr รวมถึง activeSr เอง
        let activeSr = null;
        let activeMainIdx = null;

        if (highlightedLine !== null && lineInfo[highlightedLine]) {
          const info = lineInfo[highlightedLine];
          if (info.subRoutineName !== "") {
            activeSr = info.subRoutineName;
          } else {
            // Main scope — หา mainFlow entry ที่ lineIndex ≤ highlightedLine ที่ใกล้ที่สุด
            let best = -1;
            mainFlow.forEach((entry, i) => {
              if (entry.lineIndex <= highlightedLine && entry.lineIndex > (best === -1 ? -1 : mainFlow[best].lineIndex)) {
                best = i;
              }
            });
            activeMainIdx = best === -1 ? null : best;
          }
        }

        // สร้าง activePath: path ทั้งหมดจาก top-level SR ลงถึง activeSr
        const buildActivePath = (rootSr) => {
          if (activeSr === null) return [];
          if (rootSr === activeSr) return [rootSr];
          const dfs = (sr, path, visited = new Set()) => {
            if (visited.has(sr)) return null;
            visited.add(sr);
            if (sr === activeSr) return path;
            for (const c of (callMap[sr] ?? [])) {
              const found = dfs(c, [...path, c], visited);
              if (found) return found;
            }
            return null;
          };
          return dfs(rootSr, [rootSr]) ?? [];
        };

        return (
          <div style={{ ...styles.outlinePanel, top: "2.5rem", right: "1.5rem" }}>
            <div style={styles.outlinePanelHeader}>Main Flow</div>
            {highlightedLine === null ? (
              <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
                Click a line to trace flow
              </div>
            ) : mainFlow.length === 0 ? (
              <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
                No EXSR calls in Main scope
              </div>
            ) : (
              mainFlow.map(({ lineIndex, calleeName }, idx) => {
                const topOnPath = activeSr !== null
                  ? calleeName === activeSr || srIsDescendant(activeSr, calleeName)
                  : activeMainIdx === idx;
                const activePath = topOnPath ? buildActivePath(calleeName) : [];
                const topStyle = topOnPath
                  ? { ...styles.outlineItem, fontWeight: "700", color: MARKER_COLOR, borderLeft: `3px solid ${MARKER_COLOR}` }
                  : styles.outlineItem;

                return (
                  <div key={idx} style={{ borderBottom: "1px solid #f0f0f0" }}>
                    <button
                      style={topStyle}
                      onClick={() => {
                        const el = document.querySelector(`[data-line-index="${lineIndex}"]`);
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                        toggleHighlight(lineIndex);
                      }}
                    >
                      {calleeName}
                    </button>
                    {renderCallTree(calleeName, 1, activePath)}
                  </div>
                );
              })
            )}
          </div>
        );
      })()}

      {/* Smart Search & Filter panel */}
      {showDmlFilter && fileText && (
        <div style={{ ...styles.outlinePanel, top: "auto", bottom: "2rem", right: "1.5rem" }}>
          <div style={styles.outlinePanelHeader}>DML Operations</div>
          {dmlLines.length === 0 ? (
            <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
              No WRITE / UPDATE / DELETE found
            </div>
          ) : (
            dmlLines.map((info) => {
              const factor2 = safeSubstrRune(info.text, 35, 10).trim();
              return (
                <button
                  key={info.lineIndex}
                  style={styles.outlineItem}
                  onClick={() => {
                    const el = document.querySelector(`[data-line-index="${info.lineIndex}"]`);
                    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                    toggleHighlight(info.lineIndex);
                  }}
                >
                  <span style={{ color: "#57606a", fontSize: "0.8rem", display: "block" }}>
                    #{String(info.lineIndex + 1).padStart(4, "0")}
                  </span>
                  <span style={{ fontWeight: "600", display: "block" }}>{info.operator}</span>
                  {factor2 && (
                    <span style={{ color: "#57606a", fontSize: "0.8rem", display: "block" }}>{factor2}</span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Call Hierarchy panel */}
      {showCallHierarchy && fileText && (
        <div style={{ ...styles.outlinePanel, top: "2.5rem", left: "1.5rem", right: "auto" }}>
          <div style={styles.outlinePanelHeader}>Call Hierarchy (Subroutine)</div>
          <div style={{...styles.outlinePanelHeader, backgroundColor: "#111", color: "#cccccc"}}>{fileName}</div>
          {subroutineIndex.length === 0 ? (
            <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
              No subroutines found
            </div>
          ) : (
            subroutineIndex.map((info) => ( 
              <div key={info.lineIndex} style={{ borderBottom: "1px solid #f0f0f0" }}>
                <button
                  style={styles.outlineItem}
                  onClick={() => {
                    const el = document.querySelector(`[data-line-index="${info.lineIndex}"]`);
                    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                    toggleHighlight(info.lineIndex);
                  }}
                >
                  {info.subRoutineName}
                </button>
                {(callMap[info.subRoutineName] || []).map((callee) => {
                  const calleeInfo = subroutineIndex.find((s) => s.subRoutineName === callee);
                  return (
                    <button
                      key={callee}
                      style={{ ...styles.outlineItem, paddingLeft: "1.5rem", color: "#57606a", fontSize: "0.8rem" }}
                      onClick={() => {
                        if (calleeInfo) {
                          const el = document.querySelector(`[data-line-index="${calleeInfo.lineIndex}"]`);
                          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                          toggleHighlight(calleeInfo.lineIndex);
                        }
                      }}
                    >
                      ↳ {callee}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}

    </div >
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = {
  container: {
    fontFamily: "system-ui, -apple-system, sans-serif",
    maxWidth: "60vw",
    margin: "0 auto",
    padding: "2rem 1rem",
    color: "#333",
  },
  header: {
    textAlign: "center",
    marginBottom: "2rem",
  },
  title: {
    fontSize: "2.25rem",
    fontWeight: "700",
    color: "#111",
    margin: "0 0 0.5rem 0",
  },
  subtitle: {
    color: "#666",
    margin: 0,
  },
  main: {
    display: "flex",
    flexDirection: "column",
    gap: "1.5rem",
  },
  uploadArea: {
    display: "flex",
    alignItems: "center",
    gap: "1rem",
    padding: "1.5rem",
    border: "2px dashed #ccc",
    borderRadius: "8px",
    backgroundColor: "#fafafa",
    justifyContent: "center",
  },
  hiddenInput: { display: "none" },
  uploadButton: {
    backgroundColor: "#0070f3",
    color: "white",
    padding: "0.5rem 1rem",
    borderRadius: "5px",
    cursor: "pointer",
    fontWeight: "500",
  },
  fileName: {
    fontSize: "0.9rem",
    color: "#444",
  },
  errorBox: {
    padding: "1rem",
    backgroundColor: "#fff5f5",
    color: "#e53e3e",
    borderRadius: "6px",
    border: "1px solid #fed7d7",
  },
  displayContainer: {
    border: "1px solid #e1e4e8",
    borderRadius: "8px",
    overflow: "hidden",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05)",
  },
  displayHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0.75rem 1rem",
    backgroundColor: "#f6f8fa",
    borderBottom: "1px solid #e1e4e8",
    fontWeight: "600",
    fontSize: "0.9rem",
  },
  clearButton: {
    background: "none",
    border: "none",
    color: "#e53e3e",
    cursor: "pointer",
    fontSize: "0.85rem",
  },
  lineRow: {
    display: "flex",
    alignItems: "stretch",
    maxWidth: "100%",
  },
  textArea: {
    margin: 0,
    marginLeft: "1rem",
    overflowX: "auto",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    fontFamily: "courier new",
    fontSize: "0.95rem",
    lineHeight: "1.5",
    display: "flex",
    alignItems: "center",
  },
  markerDot: {
    width: "10px",
    height: "10px",
    flexShrink: 0,
    alignSelf: "center",
    borderRadius: "50%",
  },
  subRoutineBar: {
    width: "5px",
    height: "1.675rem",   // matches default line-height
    flexShrink: 0,
    alignSelf: "center",
  },

  // ---- Popup ----
  overlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  popup: {
    fontFamily: "courier new, system-ui, -apple-system, sans-serif",
    color: "#333",
    width: "1200px",
    height: "800px",
    maxWidth: "95vw",
    maxHeight: "95vh",
    display: "flex",
    flexDirection: "column",
    backgroundColor: "#fff",
    borderRadius: "10px",
    boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
    overflow: "hidden",
  },
  popupHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "0.75rem 1rem",
    backgroundColor: "#f6f8fa",
    borderBottom: "1px solid #e1e4e8",
    fontWeight: "600",
    fontSize: "0.95rem",
  },
  popupClose: {
    background: "none",
    border: "none",
    fontSize: "1.1rem",
    cursor: "pointer",
    color: "#555",
  },
  popupContent: {
    flex: 1,
    overflow: "auto",
    padding: "2rem 1rem",
  },
  popupRow: {
    display: "flex",
    gap: "0.75rem",
    alignItems: "stretch",
    padding: "0px 4px",
    width: "max-content",
    minWidth: "100%",
    boxSizing: "border-box",
    borderRadius: "6px",
  },
  popupPre: {
    margin: 0,
    fontFamily: "courier new",
    fontSize: "0.95rem",
    lineHeight: "1.5",
    whiteSpace: "pre",
    wordBreak: "normal",
  },

  // ---- Outline panel ----
  outlinePanel: {
    position: "fixed",
    top: "1rem",
    right: "1rem",
    width: "220px",
    maxHeight: "43vh",
    overflow: "auto",
    backgroundColor: "#fff",
    border: "1px solid #e1e4e8",
    borderRadius: "8px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
    zIndex: 900,
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "0.85rem",
  },
  outlinePanelHeader: {
    padding: "0.5rem 0.75rem",
    fontWeight: "600",
    borderBottom: "1px solid #e1e4e8",
    color: "#111",
    wordBreak: "break-all",
  },
  outlineItem: {
    display: "block",
    padding: "0.3rem 0.75rem",
    cursor: "pointer",
    color: "#0070f3",
    background: "none",
    border: "none",
    width: "100%",
    textAlign: "left",
    fontSize: "0.85rem",
  },
  outlineButton: {
    background: "none",
    border: "none",
    color: "#0070f3",
    cursor: "pointer",
    fontSize: "0.85rem",
  },

  // ---- FAB button group ----
  fabGroup: {
    position: "fixed",
    bottom: "1.5rem",
    left: "1.5rem",
    display: "flex",
    flexDirection: "column",
    gap: "0.5rem",
    zIndex: 950,
  },
  fabButton: {
    padding: "0.45rem 1rem",
    borderRadius: "20px",
    border: "1px solid #c8d8ff",
    backgroundColor: "#fff",
    color: "#3b5bdb",
    cursor: "pointer",
    fontSize: "0.8rem",
    fontWeight: "600",
    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
    textAlign: "center",
  },
  fabButtonActive: {
    backgroundColor: "#3b5bdb",
    color: "#fff",
    borderColor: "#3b5bdb",
  },

  // ---- Helper panel ----
  helperOverlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  helperPanel: {
    width: "75vw",
    height: "50vh",
    backgroundColor: "#fff",
    border: "1px solid #e1e4e8",
    borderRadius: "10px",
    boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "0.85rem",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
};
