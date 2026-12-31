import { memo, useCallback } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { ROW_HEIGHT, styles } from "../styles";
import type { LineInfo } from "../types/rpgle";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import LineContent from "./LineContent";
import HighlightSelected from "./HighlightSelected";

// Thai keyboard equivalents of "r"/"R" that trigger the scope-block popup
const POPUP_KEYS = new Set(["r", "R", "พ", "ฑ"]);

const MARKER_DOT_STYLE = { marginLeft: "1rem" } as const;

interface LineRowProps {
  index: number;
  start: number;
  line: LineInfo;
  isHighlighted: boolean;
  searchHighlight: string;
  onToggleLine: (index: number) => void;
  onToggleHighlight: (index: number) => void;
}

/** แถวโค้ดหนึ่งบรรทัดแบบ memoized สำหรับรายการ virtualized */
const LineRow = memo(function LineRow({
  index,
  start,
  line,
  isHighlighted,
  searchHighlight,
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

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (POPUP_KEYS.has(e.key)) {
        onToggleLine(index);
      }
    },
    [index, onToggleLine]
  );

  const handleMarkerClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      onToggleLine(index);
    },
    [index, onToggleLine]
  );

  return (
    <div
      data-line-index={index}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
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
        searchHighlight={searchHighlight}
      />
      <HighlightSelected visible={isHighlighted} />
    </div>
  );
});

export default LineRow;
