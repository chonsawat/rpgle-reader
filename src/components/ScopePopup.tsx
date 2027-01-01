import { memo, useEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { PopupLine } from "../types/rpgle";
import { MARKER_COLOR, ROW_HEIGHT, styles } from "../styles";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import LineContent from "./LineContent";
import HighlightSelected from "./HighlightSelected";

interface ScopePopupProps {
  popupBase: number;
  popupLines: PopupLine[];
  maxLineLength: number;
  highlightedLine: number | null;
  onClose: () => void;
}

const ScopePopup = memo(function ScopePopup({
  popupBase,
  popupLines,
  maxLineLength,
  highlightedLine,
  onClose,
}: ScopePopupProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: popupLines.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "s" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (highlightedLine === null) return;
      const targetIndex = popupLines.findIndex((line) => line.index === highlightedLine);
      if (targetIndex >= 0) {
        e.preventDefault();
        rowVirtualizer.scrollToIndex(targetIndex, { align: "center" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [highlightedLine, popupLines, rowVirtualizer]);

  const contentMinWidth = `calc(${Math.max(maxLineLength, 80)}ch + 160px)`;
  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.popup} role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div style={styles.popupHeader}>
          <span>
            DBG{String(popupBase).padStart(3, "0")} or higher
            {" · "}{popupLines.length} line{popupLines.length !== 1 ? "s" : ""}
            {" | "}{popupLines[0]?.popupSubRoutine || "Main"}
          </span>
          <button onClick={onClose} style={styles.popupClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div ref={scrollRef} style={styles.popupContent}>
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              minWidth: contentMinWidth,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualItems.map((virtualRow) => {
              const line = popupLines[virtualRow.index];
              const markerColor = line.popupColorScope === line.colorScope
                ? MARKER_COLOR
                : "transparent";
              return (
                <div
                  key={line.index}
                  className="popupRow"
                  style={{
                    ...styles.popupRow,
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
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
    </div>
  );
});

export default ScopePopup;
