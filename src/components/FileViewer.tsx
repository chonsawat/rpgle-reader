import { forwardRef, useImperativeHandle, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ROW_HEIGHT, styles } from "../styles";
import type { LineInfo } from "../types/rpgle";
import LineRow from "./LineRow";

const RULER_TEXT =
  "     CL0N01Factor1+++++++Opcode(E)+Factor2+++++++Result++++++++Len++D+HiLoEq....Comments";

export interface FileViewerHandle {
  scrollToLine: (index: number) => void;
  setAltHeldAttr: (held: boolean) => void;
}

interface FileViewerProps {
  lineInfo: LineInfo[];
  maxLineLength: number;
  highlightedLine: number | null;
  showRuler: boolean;
  onOpenSearch: () => void;
  onClear: () => void;
  onToggleLine: (index: number) => void;
  onToggleHighlight: (index: number) => void;
}

const FileViewer = forwardRef<FileViewerHandle, FileViewerProps>(function FileViewer(
  {
    lineInfo,
    maxLineLength,
    highlightedLine,
    showRuler,
    onOpenSearch,
    onClear,
    onToggleLine,
    onToggleHighlight,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const rulerVirtualIndex =
    showRuler && highlightedLine !== null && highlightedLine >= 0 && highlightedLine < lineInfo.length
      ? highlightedLine
      : -1;
  const hasRulerRow = rulerVirtualIndex >= 0;
  const totalRows = lineInfo.length + (hasRulerRow ? 1 : 0);

  const rowVirtualizer = useVirtualizer({
    count: totalRows,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  useImperativeHandle(
    ref,
    () => ({
      scrollToLine: (index: number) => {
        if (index >= 0 && index < lineInfo.length) {
          // ruler จะถูกแทรกเหนือบรรทัดที่ถูก highlight หลัง state อัปเดต
          const targetIndex = showRuler ? index + 1 : index;
          rowVirtualizer.scrollToIndex(targetIndex, { align: "center" });
        }
      },
      setAltHeldAttr: (held: boolean) => {
        if (!containerRef.current) return;
        if (held) {
          containerRef.current.setAttribute("data-alt-held", "true");
        } else {
          containerRef.current.removeAttribute("data-alt-held");
        }
      },
    }),
    [lineInfo.length, rowVirtualizer, showRuler]
  );

  const contentMinWidth = `calc(${Math.max(maxLineLength, RULER_TEXT.length)}ch + 160px)`;
  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div ref={containerRef} style={styles.displayContainer}>
      <div style={styles.displayHeader}>
        <span>File Contents</span>
        <div style={styles.headerActions}>
          <button type="button" onClick={onOpenSearch} style={styles.headerButton} title="Find in file (Ctrl+F)">
            Search
          </button>
          <button type="button" onClick={onClear} style={styles.clearButton}>Clear</button>
        </div>
      </div>

      <div ref={scrollRef} style={styles.scrollViewport}>
        <div style={{ minWidth: contentMinWidth, width: "100%" }}>
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualItems.map((virtualRow) => {
              const virtualIndex = virtualRow.index;
              if (hasRulerRow && virtualIndex === rulerVirtualIndex) {
                return (
                  <div
                    key="ruler"
                    style={{
                      ...styles.rulerRow,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <div style={{ width: "5px", flexShrink: 0 }} />
                    <div style={{ width: "10px", marginLeft: "1rem", flexShrink: 0 }} />
                    {/* ghost DBG label — invisible แต่ขนาดเท่ากัน เพื่อ align */}
                    <pre style={{ ...styles.textArea, padding: "2px", paddingLeft: "4px", paddingRight: "4px", borderRadius: "6px", visibility: "hidden", flexShrink: 0 }}>DBG000</pre>
                    {/* ruler text — ใช้ style เดียวกับ text pre ใน LineContent */}
                    <pre style={{ ...styles.textArea, flex: 1, height: "100%", marginLeft: "1rem", paddingLeft: "0.5rem", paddingTop: "2px", paddingBottom: "2px", marginRight: "0.5rem", color: "#3b5bdb" }}>
                      {RULER_TEXT}
                    </pre>
                    <div style={{ width: "5px", marginLeft: "auto", marginRight: "0.25rem", flexShrink: 0 }} />
                  </div>
                );
              }

              const index = hasRulerRow && virtualIndex > rulerVirtualIndex ? virtualIndex - 1 : virtualIndex;
              return (
                <LineRow
                  key={index}
                  index={index}
                  start={virtualRow.start}
                  line={lineInfo[index]}
                  isHighlighted={highlightedLine === index}
                  onToggleLine={onToggleLine}
                  onToggleHighlight={onToggleHighlight}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});

export default FileViewer;
