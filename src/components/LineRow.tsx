import { memo, useCallback, useRef } from "react";
import type { MouseEvent } from "react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { ROW_HEIGHT, styles } from "../styles";
import type { LineInfo } from "../types/rpgle";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import LineContent from "./LineContent";
import HighlightSelected from "./HighlightSelected";

// r / R (รวม Shift) สำหรับเปิด scope-block popup
const POPUP_HOTKEY = {
  default: "R",
  alternates: ["Shift+R"],
} as const;

const MARKER_DOT_STYLE = { marginLeft: "1rem" } as const;

interface LineRowProps {
  index: number;
  start: number;
  line: LineInfo;
  isHighlighted: boolean;
  onToggleLine: (index: number) => void;
  onToggleHighlight: (index: number) => void;
}

/** แถวโค้ดหนึ่งบรรทัดแบบ memoized สำหรับรายการ virtualized */
const LineRow = memo(function LineRow({
  index,
  start,
  line,
  isHighlighted,
  onToggleLine,
  onToggleHighlight,
}: LineRowProps) {
  const handleClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (e.altKey) {
        onToggleLine(index);
      }
      if (
        e.button === 0 &&
        !e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey &&
        !e.metaKey
      ) {
        onToggleHighlight(index);
      }
    },
    [index, onToggleLine, onToggleHighlight]
  );

  const rowRef = useRef<HTMLDivElement>(null);
  const handlePopupHotkey = useCallback(() => {
    onToggleLine(index);
  }, [index, onToggleLine]);

  useHotkey(POPUP_HOTKEY, handlePopupHotkey, {
    target: rowRef,
    preventDefault: false,
    stopPropagation: false,
  });

  const handleMarkerClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      onToggleLine(index);
    },
    [index, onToggleLine]
  );

  return (
    <div
      ref={rowRef}
      data-line-index={index}
      tabIndex={0}
      onClick={handleClick}
      title={`Line ${index + 1}`}
      className="line-row"
      style={{
        ...styles.lineRow,
        position: "absolute",
        top: 0,
        left: 0,
        transform: `translateY(${start}px)`,
        height: `${ROW_HEIGHT}px`,
      }}
    >
      <SubroutineBar color={line.subRoutineColor} />
      <MarkerDot
        visible={line.marker}
        style={MARKER_DOT_STYLE}
        onClick={line.marker ? handleMarkerClick : undefined}
      />
      <LineContent
        colorScope={line.colorScope}
        text={line.text}
        marker={line.marker}
        backgroundColor={line.backgroundColor}
      />
      <HighlightSelected visible={isHighlighted} />
    </div>
  );
});

export default LineRow;
