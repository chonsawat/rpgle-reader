import { useState, useEffect, useMemo } from "react";
import { safeSubstrRune } from "./utils/rpgle";

// Colour of the little circle shown before the DBGxxx box
const MARKER_COLOR = "#db2373";

function randomColor() {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 70%, 45%)`;
}

export default function App() {
  const [fileText, setFileText] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  // Currently clicked line: { index } or null
  const [selectedLine, setSelectedLine] = useState(null);
  const [ctrlHeld, setCtrlHeld] = useState(false);

  // Per-line info: uppercased text, scope level and background colour
  const lineInfo = useMemo(() => {
    var fileTextData = fileText ? fileText.split("\n") : [];
    let scope = 0;
    var subRoutineName = "";
    var subRoutineColor = "";
    var subRoutineEndColor = "";
    return fileTextData.map((textline) => {
      var operator;
      var colorScope = scope;
      var text = textline.toUpperCase();
      var marker = false; // true for IF / ELSE / END lines (cursor bar)

      if (text.length > 25 && text.length > 6) {
        if (safeSubstrRune(text, 6, 1) !== "*") {
          operator = safeSubstrRune(text, 25, 10).trim();
          if (
            safeSubstrRune(operator, 0, 2) === "IF" ||
            safeSubstrRune(operator, 0, 2) === "DO" ||
            safeSubstrRune(operator, 0, 3) === "FOR" ||
            safeSubstrRune(operator, 0, 7) === "MONITOR" ||
            safeSubstrRune(operator, 0, 6) === "SELECT"
          ) {
            marker = true;
            scope += 1;
            colorScope = scope;
          }

          if (
            safeSubstrRune(operator, 0, 4) === "ELSE" ||
            safeSubstrRune(operator, 0, 4) === "WHEN" ||
            safeSubstrRune(operator, 0, 5) === "OTHER"
          ) {
            marker = true;
          }

          if (
            safeSubstrRune(operator, 0, 3) === "END" &&
            safeSubstrRune(operator, 0, 5) !== "ENDSR" &&
            safeSubstrRune(operator, 0, 5) !== "ENDCS"
          ) {
            marker = true;
            scope -= 1;
            colorScope = scope + 1;
          }

          // Sub Routine Name
          if (safeSubstrRune(operator, 0, 5) === "BEGSR") {
            subRoutineName = safeSubstrRune(text, 11, 10).trim();
            subRoutineColor = randomColor();
          }

          if (safeSubstrRune(operator, 0, 5) === "ENDSR") {
            subRoutineEndColor = subRoutineColor;
            subRoutineName = "";
            subRoutineColor = "";
          }
        }
      }

      var alpha = 0.6;
      var color = 255 - ((colorScope % 17) + 1) * 15;
      var shift = 250 - Math.floor(colorScope / 17) * 50;
      var backgroundColor =
        colorScope !== 0 ? `rgba(${color}, ${color}, ${shift}, ${alpha})` : "";

      var lineSubRoutineColor = subRoutineColor || subRoutineEndColor;
      subRoutineEndColor = "";

      return { text, colorScope, backgroundColor, marker, subRoutineName, subRoutineColor: lineSubRoutineColor };
    });
  }, [fileText]);

  // Lines shown in the popup: the contiguous block around the clicked line.
  // Three-way branch based on the clicked line's scope and subroutine context:
  //   Case A (scope > 0)         — walk outward while colorScope >= base (original logic)
  //   Case B (scope 0, in SR)    — walk outward while subRoutineName matches, include ENDSR boundary
  //   Case C (scope 0, in Main)  — walk outward while line is NOT inside any subroutine,
  //                                including higher-DBG lines nested within Main scope
  let popupLines = [];
  let popupBase = 0;
  if (selectedLine && lineInfo[selectedLine.index]) {
    const clickedInfo = lineInfo[selectedLine.index];
    const base = Math.max(0, clickedInfo.colorScope);
    popupBase = base;
    let start = selectedLine.index;
    let end = selectedLine.index;

    // Detect if the clicked line is an ENDSR line:
    // ENDSR has subRoutineName === "" but subRoutineColor !== "".
    // Recover the subroutine name from the preceding line.
    const isEndsrLine =
      clickedInfo.subRoutineName === "" &&
      clickedInfo.subRoutineColor !== "" &&
      selectedLine.index > 0 &&
      lineInfo[selectedLine.index - 1].subRoutineName !== "";
    const endsrSrName = isEndsrLine
      ? lineInfo[selectedLine.index - 1].subRoutineName
      : "";

    if (base > 0) {
      // Case A: original colorScope walk
      while (start > 0 && lineInfo[start - 1].colorScope >= base) start--;
      while (end < lineInfo.length - 1 && lineInfo[end + 1].colorScope >= base) end++;
    } else if (clickedInfo.subRoutineName !== "" || isEndsrLine) {
      // Case B: scope-0 line inside a named subroutine (or the ENDSR line) — bound to BEGSR…ENDSR
      const srTarget = clickedInfo.subRoutineName || endsrSrName;
      while (start > 0 && lineInfo[start - 1].subRoutineName === srTarget) start--;
      // Walk forward: include lines still in the subroutine, plus the ENDSR line
      // (ENDSR has subRoutineName === "" but subRoutineColor !== "")
      while (
        end < lineInfo.length - 1 &&
        (lineInfo[end + 1].subRoutineName === srTarget ||
          (lineInfo[end].subRoutineName === srTarget && lineInfo[end + 1].subRoutineColor !== ""))
      ) end++;
    } else {
      // Case C: scope-0 Main line — walk while the next/prev line is NOT inside a subroutine.
      // This includes higher-DBG lines (colorScope > 0) nested within Main scope.
      const isNotInSR = (i) =>
        lineInfo[i].subRoutineName === "" &&
        lineInfo[i].subRoutineColor === "";
      while (start > 0 && isNotInSR(start - 1)) start--;
      while (end < lineInfo.length - 1 && isNotInSR(end + 1)) end++;
    }

    popupLines = lineInfo
      .slice(start, end + 1)
      .map((info, i) => ({
        ...info,
        index: start + i,
        popupColorScope: clickedInfo.colorScope,
        // For ENDSR lines, show the subroutine name in the popup header instead of ""
        popupSubRoutine: clickedInfo.subRoutineName || endsrSrName
      }));
  }

  // Close popup with Escape key; track Ctrl held state
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedLine(null);
      if (e.key === "Control") setCtrlHeld(true);
    };
    const onKeyUp = (e) => {
      if (e.key === "Control") setCtrlHeld(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Lock background scrolling
  useEffect(() => {
    document.body.style.overflow = selectedLine ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [selectedLine]);

  // Click a line: open popup; click the same line again: close it
  const toggleLine = (index) => {
    setSelectedLine((prev) =>
      prev && prev.index === index ? null : { index },
    );
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];

    // Reset states on new upload
    setError("");
    setFileText("");
    setFileName("");
    setSelectedLine(null);

    if (!file) return;

    // Optional safety check: Ensure it's a plain text file format
    const allowedExtensions =
      /(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i;
    if (!allowedExtensions.exec(file.name)) {
      setError(
        "Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle)",
      );
      return;
    }

    setFileName(file.name);

    const reader = new FileReader();

    // Triggered when file reading finishes successfully
    reader.onload = (e) => {
      const content = e.target.result;
      setFileText(content);
    };

    // Triggered if the file reader encounters an error
    reader.onerror = () => {
      setError("Error reading file. Please try again.");
    };

    // Read the file object as a plain text string
    reader.readAsText(file);
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>React File Text Viewer</h1>
        <p style={styles.subtitle}>
          Upload any plain text file to view its contents instantly.
        </p>
      </header>

      <main style={styles.main}>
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

        {error && <div style={styles.errorBox}>{error}</div>}

        {fileText && (
          <div style={styles.displayContainer}>
            <div style={styles.displayHeader}>
              <span>File Contents</span>
              <button
                onClick={() => {
                  setFileText("");
                  setFileName("");
                  setError("");
                  setSelectedLine(null);
                }}
                style={styles.clearButton}
              >
                Clear
              </button>
            </div>
            {lineInfo.map(
              ({ text, colorScope, backgroundColor, marker, subRoutineColor }, index) => {
                const isSelected = selectedLine && selectedLine.index === index;

                return (
                  <div
                    key={index}
                    tabIndex={0}
                    onClick={(e) => { if (e.ctrlKey) toggleLine(index); }}
                    onKeyDown={(e) => { if (e.key === "r" || e.key === "R" || e.key === "พ" || e.key === "ฑ") { toggleLine(index); } }}
                    title="Click to open this line's scope block in a popup"
                    style={{
                      ...styles.textArea,
                      display: "flex",
                      alignItems: "center",
                      maxWidth: "100%",
                      cursor: ctrlHeld ? "pointer" : "default",
                      outline: isSelected ? "1px solid #0070f3" : "none",
                    }}
                  >
                    <div
                      className="subroutineMarker"
                      style={{
                        ...styles.subRoutineBar,
                        backgroundColor: subRoutineColor || "transparent",
                        borderRadius: subRoutineColor ? "0px" : "50%",
                      }}>
                    </div>
                    <div
                      style={{
                        ...styles.markerBar,
                        marginLeft: "1rem",
                        backgroundColor: marker ? MARKER_COLOR : "transparent",
                      }}
                    />
                    <pre
                      style={{
                        ...styles.textArea,
                        backgroundColor: backgroundColor,
                        padding: "2px",
                        borderRadius: "6px",
                        fontWeight: marker ? "bold" : "normal",
                      }}
                    >
                      DBG{String(colorScope).padStart(3, "0")}
                    </pre>
                    <pre
                      style={{
                        ...styles.textArea,
                        backgroundColor: backgroundColor,
                        padding: "2px",
                        flex: 1,
                        width: "100%",
                        height: "100%",
                        fontWeight: marker ? "bold" : "normal",
                      }}
                    >
                      {text}
                    </pre>
                  </div>
                );
              },
            )}
          </div>
        )}
      </main>

      {/* Popup window: 1200px x 800px, shows the clicked line's scope block */}
      {selectedLine && (
        <div style={styles.overlay} onClick={() => setSelectedLine(null)}>
          <div
            style={styles.popup}
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.popupHeader}>
              <span>
                DBG
                {String(popupBase).padStart(3, "0")} or higher ·{" "}
                {popupLines.length} line
                {popupLines.length === 1 ? "" : "s"}
                {popupLines[0].popupSubRoutine ? ` | ${popupLines[0].popupSubRoutine}` : " | Main"}
              </span>
              <button
                onClick={() => setSelectedLine(null)}
                style={styles.popupClose}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div style={styles.popupContent}>
              {popupLines.map((line) => {
                // console.log(String());
                var markPopupCondition =
                  line.popupColorScope === line.colorScope
                    ? MARKER_COLOR
                    : "transparent";

                return (
                  <div
                    key={line.index}
                    style={{
                      ...styles.popupRow,
                      outline:
                        line.index === selectedLine.index
                          ? "0px solid #0070f3"
                          : "none",
                    }}
                  >
                    <div
                      className="subroutineMarker"
                      style={{
                        ...styles.subRoutineBar,
                        backgroundColor: line.subRoutineColor || "transparent",
                        borderRadius: line.subRoutineColor ? "0px" : "50%",
                      }}>
                    </div>
                    <div
                      style={{
                        ...styles.markerBar,
                        backgroundColor: line.marker
                          ? markPopupCondition
                          : "transparent",
                      }}
                    />
                    <pre
                      style={{
                        ...styles.popupMeta,
                        backgroundColor: line.backgroundColor,
                        fontWeight: line.marker ? "bold" : "normal",
                      }}
                    >
                      DBG{String(line.colorScope).padStart(3, "0")}
                    </pre>
                    <pre
                      style={{
                        ...styles.popupText,
                        backgroundColor: line.backgroundColor,
                        fontWeight: line.marker ? "bold" : "normal",
                      }}
                    >
                      {line.text}
                    </pre>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Inline minimalist styling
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
  hiddenInput: {
    display: "none",
  },
  uploadButton: {
    backgroundColor: "#0070f3",
    color: "white",
    padding: "0.5rem 1rem",
    borderRadius: "5px",
    cursor: "pointer",
    fontWeight: "500",
    transition: "background-color 0.2s",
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
  textArea: {
    margin: 0,
    marginLeft: "1rem",
    backgroundColor: "#ffffff",
    overflowX: "auto",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    fontFamily: "courier new",
    fontSize: "0.95rem",
    lineHeight: "1.5",
    maxHeight: "500px",
  },

  // Little circle shown before the DBGxxx box on marked lines
  markerBar: {
    width: "10px",
    height: "10px",
    flexShrink: 0,
    alignSelf: "center",
    borderRadius: "50%",
  },

  // Little circle shown before the DBGxxx box on marked lines
  subRoutineBar: {
    width: "5px",
    height: "26.797px",
    flexShrink: 0,
    alignSelf: "center",
    borderRadius: "50%",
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
    maxWidth: "95vw", // keep it usable on small screens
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
    alignItems: "stretch", // badge and text fill the full row height
    padding: "0px 4px",
    width: "max-content", // grow with the longest line so it can scroll sideways
    minWidth: "100%",
    boxSizing: "border-box",
    borderRadius: "6px",
  },
  // Same look as the DBGxxx badge in the main container
  popupMeta: {
    flexShrink: 0,
    margin: 0,
    padding: "1px",
    borderRadius: "6px",
    fontFamily: "courier new",
    fontSize: "0.95rem",
    lineHeight: "1.5",
    whiteSpace: "pre",
  },
  popupText: {
    margin: 0,
    flex: 1,
    fontFamily: "courier new",
    fontSize: "0.95rem",
    lineHeight: "1.5",
    whiteSpace: "pre",
    wordBreak: "normal",
  },
};
