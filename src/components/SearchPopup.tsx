import { memo, useDeferredValue, useMemo, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { LineInfo, SearchMode, SearchSnippet } from "../types/rpgle";
import { ROW_HEIGHT, styles } from "../styles";
import { isDarkColor } from "../utils/parser";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import HighlightSelected from "./HighlightSelected";

const CONTEXT_LINES = 2;
const HEADER_ROW_HEIGHT = 26;
const DIVIDER_ROW_HEIGHT = 17;

type SearchRowItem =
  | { kind: "divider"; key: string }
  | { kind: "header"; key: string; label: string }
  | { kind: "line"; key: string; lineIndex: number; isMatch: boolean };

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
  for (let i = 0; i < lineInfo.length; i += 1) {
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

/** เลือกสีตัวอักษรให้ตัดกับสีพื้นหลัง (พื้นหลังมืด → ตัวอักษรสีขาว) */
function getTextColor(backgroundColor: string): CSSProperties {
  if (!backgroundColor) return {};
  const rgbMatch = backgroundColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch && isDarkColor(Number(rgbMatch[1]), Number(rgbMatch[3]))) {
    return { color: "#ffffffc9" };
  }
  return {};
}

/** ไฮไลต์ substring ที่ตรงกับคำค้นหาแบบไม่สนตัวพิมพ์เล็ก/ใหญ่ */
function highlightMatches(text: string, needle: string): ReactNode {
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

const SearchPopup = memo(function SearchPopup({
  lineInfo,
  query,
  mode,
  highlightedLine,
  onQueryChange,
  onSelectLine,
  onClose,
}: SearchPopupProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const deferredQuery = useDeferredValue(query);

  useHotkey("Escape", onClose, { target: popupRef });

  const { snippets, totalMatches } = useMemo(
    () => buildSearchSnippets(lineInfo, deferredQuery, mode),
    [lineInfo, deferredQuery, mode],
  );

  const { rows, maxLineLength } = useMemo(() => {
    const list: SearchRowItem[] = [];
    let maxLen = 0;

    for (let s = 0; s < snippets.length; s += 1) {
      const snippet = snippets[s];
      if (s > 0) {
        list.push({ kind: "divider", key: `div-${snippet.start}` });
      }
      const srLabels = Array.from(
        new Set(snippet.matchIndices.map((idx) => getSubroutineLabel(lineInfo, idx))),
      );
      list.push({
        kind: "header",
        key: `hdr-${snippet.start}`,
        label: srLabels.join(" / "),
      });

      const matchSet = new Set(snippet.matchIndices);
      for (let i = snippet.start; i <= snippet.end; i += 1) {
        const len = lineInfo[i].text.length;
        if (len > maxLen) maxLen = len;
        list.push({
          kind: "line",
          key: `ln-${snippet.start}-${i}`,
          lineIndex: i,
          isMatch: matchSet.has(i),
        });
      }
    }

    return { rows: list, maxLineLength: maxLen };
  }, [snippets, lineInfo]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (idx) => {
      const item = rows[idx];
      if (item.kind === "header") return HEADER_ROW_HEIGHT;
      if (item.kind === "divider") return DIVIDER_ROW_HEIGHT;
      return ROW_HEIGHT;
    },
    overscan: 20,
  });

  const trimmedQuery = deferredQuery.trim();
  const needle = trimmedQuery.toUpperCase();
  const contentMinWidth = `calc(${Math.max(maxLineLength, 80)}ch + 220px)`;
  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div
        ref={popupRef}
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
            style={{ ...styles.searchInput, flex: 1, width: "auto" }}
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

        <div ref={scrollRef} style={styles.popupContent}>
          {!trimmedQuery ? (
            <div style={{ color: "#57606a", fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "0.9rem" }}>
              Type a name or keyword to search
            </div>
          ) : rows.length === 0 ? (
            <div style={{ color: "#57606a", fontFamily: "system-ui, -apple-system, sans-serif", fontSize: "0.9rem" }}>
              No matches found for &quot;{trimmedQuery}&quot;
            </div>
          ) : (
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                minWidth: contentMinWidth,
                width: "100%",
                position: "relative",
              }}
            >
              {virtualItems.map((virtualRow) => {
                const item = rows[virtualRow.index];
                if (item.kind === "divider") {
                  return (
                    <div
                      key={item.key}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: `${DIVIDER_ROW_HEIGHT}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <div style={{ ...styles.searchDivider, margin: 0, width: "100%" }} />
                    </div>
                  );
                }

                if (item.kind === "header") {
                  return (
                    <div
                      key={item.key}
                      style={{
                        ...styles.searchSnippetHeader,
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: `${HEADER_ROW_HEIGHT}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                        marginBottom: 0,
                        boxSizing: "border-box",
                      }}
                    >
                      {item.label}
                    </div>
                  );
                }

                const i = item.lineIndex;
                const info = lineInfo[i];
                const isMatch = item.isMatch;
                const bold: CSSProperties = { fontWeight: info.marker || isMatch ? "bold" : "normal" };
                const rowBg = isMatch ? styles.searchMatchRow.backgroundColor : undefined;
                const dbgTextColor = getTextColor(info.backgroundColor);
                const codeTextColor = isMatch ? {} : dbgTextColor;

                let shadowColor = {}
                if (rowBg) {
                  shadowColor = {
                    outline: `2px solid ${rowBg}`,
                    mixBlendMode: "multiply"
                  }
                }

                return (
                  <div
                    key={item.key}
                    className="popupRow"
                    style={{
                      ...shadowColor,
                      ...styles.popupRow,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      transform: `translateY(${virtualRow.start}px)`,
                      cursor: "pointer",
                      ...(rowBg ? { backgroundColor: rowBg } : {}),
                    }}
                    onClick={() => {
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
                        ...dbgTextColor,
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
                        ...codeTextColor,
                        ...(isMatch ? "" : dbgTextColor),
                        flex: 1,
                        backgroundColor: isMatch ? "transparent" : info.backgroundColor,
                        paddingLeft: "0.5rem",
                        paddingTop: "2px",
                        paddingBottom: "2px",
                        marginRight: "0.5rem",
                      }}
                    >
                      {isMatch ? highlightMatches(info.text, needle) : info.text}
                    </pre>
                    <HighlightSelected visible={highlightedLine === i} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div >
  );
});

export default SearchPopup;
