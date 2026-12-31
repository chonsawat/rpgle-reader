import { useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { LineInfo, SearchMode, SearchSnippet } from "../types/rpgle";
import { styles } from "../styles";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import HighlightSelected from "./HighlightSelected";

const CONTEXT_LINES = 2;

interface SearchPopupProps {
  lineInfo: LineInfo[];
  query: string;
  mode: SearchMode;
  highlightedLine: number | null;
  onQueryChange: (query: string) => void;
  onSelectLine: (index: number) => void;
  onClose: () => void;
}

/** รวมช่วง context -2/+2 ของแต่ละบรรทัดที่ match เข้าด้วยกันหากซ้อนหรือติดกัน */
function buildSearchSnippets(
  lineInfo: LineInfo[],
  query: string,
  mode: SearchMode,
): { snippets: SearchSnippet[]; totalMatches: number } {
  const trimmed = query.trim().toUpperCase();
  if (!trimmed) return { snippets: [], totalMatches: 0 };

  const matchIndices: number[] = [];
  for (let i = 0; i < lineInfo.length; i++) {
    // mode === "all" — จุดขยายสำหรับ filter ประเภทอื่นในอนาคต
    if (mode === "all" && lineInfo[i].text.includes(trimmed)) {
      matchIndices.push(i);
    }
  }

  const snippets: SearchSnippet[] = [];
  for (const idx of matchIndices) {
    const start = Math.max(0, idx - CONTEXT_LINES);
    const end = Math.min(lineInfo.length - 1, idx + CONTEXT_LINES);
    const prev = snippets[snippets.length - 1];
    if (prev && start <= prev.end + 1) {
      prev.end = Math.max(prev.end, end);
      prev.matchIndices.push(idx);
    } else {
      snippets.push({ start, end, matchIndices: [idx] });
    }
  }

  return { snippets, totalMatches: matchIndices.length };
}

/** ดึงชื่อ subroutine ของบรรทัด (รองรับบรรทัด ENDSR ที่ subRoutineName ถูกเคลียร์แล้ว) */
function getSubroutineLabel(lineInfo: LineInfo[], index: number): string {
  const info = lineInfo[index];
  if (info.subRoutineName) return info.subRoutineName;
  if (info.subRoutineColor && index > 0 && lineInfo[index - 1].subRoutineName) {
    return lineInfo[index - 1].subRoutineName;
  }
  return "Main";
}

/** ไฮไลต์ substring ที่ตรงกับคำค้นหาแบบไม่สนตัวพิมพ์เล็ก/ใหญ่ */
function highlightMatches(text: string, query: string): ReactNode {
  const needle = query.trim().toUpperCase();
  if (!needle) return text;

  const upper = text.toUpperCase();
  const parts: ReactNode[] = [];
  let cursor = 0;
  let found = upper.indexOf(needle, cursor);
  let key = 0;

  while (found !== -1) {
    if (found > cursor) {
      parts.push(text.slice(cursor, found));
    }
    parts.push(
      <mark key={key++} style={styles.searchHighlightMark}>
        {text.slice(found, found + needle.length)}
      </mark>,
    );
    cursor = found + needle.length;
    found = upper.indexOf(needle, cursor);
  }

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }

  return parts;
}

export default function SearchPopup({
  lineInfo,
  query,
  mode,
  highlightedLine,
  onQueryChange,
  onSelectLine,
  onClose,
}: SearchPopupProps) {
  const { snippets, totalMatches } = useMemo(
    () => buildSearchSnippets(lineInfo, query, mode),
    [lineInfo, query, mode],
  );

  const trimmedQuery = query.trim();

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div
        style={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={styles.popupHeader}>
          <span>
            Search
            {trimmedQuery && (
              <>
                {" · "}{totalMatches} match{totalMatches !== 1 ? "es" : ""}
                {snippets.length > 0 && (
                  <>
                    {" in "}{snippets.length} snippet{snippets.length !== 1 ? "s" : ""}
                  </>
                )}
              </>
            )}
          </span>
          <button onClick={onClose} style={styles.popupClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div style={styles.searchBarRow}>
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by name or keyword... (±2 context lines)"
            style={styles.searchInput}
            autoFocus
          />
          {query && (
            <button
              onClick={() => onQueryChange("")}
              style={{ ...styles.popupClose, fontSize: "0.9rem", padding: "0 0.25rem" }}
              aria-label="Clear search"
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div style={styles.popupContent}>
          {!trimmedQuery ? (
            <div style={{ color: "#57606a", fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "0.9rem" }}>
              Type a name or keyword to search
            </div>
          ) : snippets.length === 0 ? (
            <div style={{ color: "#57606a", fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "0.9rem" }}>
              No matches found for &quot;{trimmedQuery}&quot;
            </div>
          ) : (
            snippets.map((snippet, snippetIdx) => {
              const matchSet = new Set(snippet.matchIndices);
              const rows: ReactNode[] = [];

              for (let i = snippet.start; i <= snippet.end; i++) {
                const info = lineInfo[i];
                const isMatch = matchSet.has(i);
                const bold: CSSProperties = { fontWeight: info.marker || isMatch ? "bold" : "normal" };
                const rowBg = isMatch ? styles.searchMatchRow.backgroundColor : undefined;

                rows.push(
                  <div
                    key={i}
                    className="popupRow"
                    style={{
                      ...styles.popupRow,
                      cursor: "pointer",
                      ...(rowBg ? { backgroundColor: rowBg } : {}),
                    }}
                    onClick={() => {
                      const el = document.querySelector(`[data-line-index="${i}"]`);
                      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                      onSelectLine(i);
                      onClose();
                    }}
                  >
                    <span style={styles.searchLineNum}>#{String(i + 1).padStart(4, "0")}</span>
                    <SubroutineBar color={info.subRoutineColor} />
                    <MarkerDot visible={info.marker} />
                    <pre
                      style={{
                        ...styles.popupPre,
                        ...bold,
                        padding: "2px 4px",
                        borderRadius: "6px",
                        backgroundColor: info.backgroundColor,
                      }}
                    >
                      DBG{String(info.colorScope).padStart(3, "0")}
                    </pre>
                    <pre
                      style={{
                        ...styles.popupPre,
                        ...bold,
                        flex: 1,
                        backgroundColor: isMatch ? "transparent" : info.backgroundColor,
                        paddingLeft: "0.5rem",
                        paddingTop: "2px",
                        paddingBottom: "2px",
                        marginRight: "0.5rem",
                      }}
                    >
                      {isMatch ? highlightMatches(info.text, query) : info.text}
                    </pre>
                    <HighlightSelected visible={highlightedLine === i} />
                  </div>,
                );
              }

              const srLabels = Array.from(
                new Set(snippet.matchIndices.map((idx) => getSubroutineLabel(lineInfo, idx))),
              );

              return (
                <div key={snippet.start}>
                  {snippetIdx > 0 && <div style={styles.searchDivider} />}
                  <div style={styles.searchSnippetHeader}>{srLabels.join(" / ")}</div>
                  {rows}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
