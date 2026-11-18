import { useState, useEffect } from "react";
import { safeSubstrRune } from "./utils/rpgle";

export default function App() {
  const [fileText, setFileText] = useState("");
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  // Currently opened line in the popup: { index, text, scope } or null
  const [selectedLine, setSelectedLine] = useState(null);

  var fileTextData = [];
  if (fileText) {
    fileTextData = fileText.split("\n");
  }
  var scope = 0;

  // Close popup with the Escape key
  useEffect(() => {
    if (!selectedLine) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedLine(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLine]);

  // Click a line: open popup; click the same line again: close it
  const toggleLine = (index, text, colorScope) => {
    setSelectedLine((prev) =>
      prev && prev.index === index ? null : { index, text, scope: colorScope },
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
    const allowedExtensions = /(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i;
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
                  setSelectedLine(null);
                }}
                style={styles.clearButton}
              >
                Clear
              </button>
            </div>
            {fileTextData.map((textline, index) => {
              var operator;
              var colorScope = scope;
              var text = textline.toUpperCase();

              if (text.length > 25 && text.length > 6) {
                if (safeSubstrRune(text, 6, 1) !== "*") {
                  operator = safeSubstrRune(text, 25, 10).trim();
                  if (
                    safeSubstrRune(operator, 0, 2) === "IF" ||
                    safeSubstrRune(operator, 0, 2) === "DO" ||
                    safeSubstrRune(operator, 0, 6) === "SELECT"
                  ) {
                    scope += 1;
                    colorScope = scope;
                  }

                  if (
                    safeSubstrRune(operator, 0, 3) === "END" &&
                    safeSubstrRune(operator, 0, 5) !== "ENDSR" &&
                    safeSubstrRune(operator, 0, 5) !== "ENDCS"
                  ) {
                    scope -= 1;
                    colorScope = scope + 1;
                  }
                }
              }

              var alpha = 0.6;
              var color = 255 - ((colorScope % 17) + 1) * 15;
              var shift = 250 - Math.floor(colorScope / 17) * 50;
              var backgroundColor =
                colorScope !== 0
                  ? `rgba(${color}, ${color}, ${shift}, ${alpha})`
                  : "";

              const isSelected = selectedLine && selectedLine.index === index;

              return (
                <div
                  key={index}
                  onClick={() => toggleLine(index, text, colorScope)}
                  title="Click to open this line in a popup"
                  style={{
                    ...styles.textArea,
                    display: "flex",
                    alignItems: "center",
                    maxWidth: "100%",
                    cursor: "pointer",
                    outline: isSelected ? "2px solid #0070f3" : "none",
                  }}
                >
                  <pre
                    style={{
                      ...styles.textArea,
                      backgroundColor: backgroundColor,
                      padding: "2px",
                      borderRadius: "6px",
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
                    }}
                  >
                    {text}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Popup window: 800px x 600px, shows the clicked line's text */}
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
                Line {selectedLine.index + 1} · Scope{" "}
                {String(selectedLine.scope).padStart(3, "0")}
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
              <pre style={styles.popupText}>{selectedLine.text}</pre>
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
    width: "800px",
    height: "600px",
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
    padding: "1rem",
  },
  popupText: {
    margin: 0,
    fontFamily: "courier new",
    fontSize: "1rem",
    lineHeight: "1.5",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
};