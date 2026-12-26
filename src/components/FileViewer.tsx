import React from "react";
import { styles } from "../styles";
import type { LineInfo } from "../types/rpgle";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import LineContent from "./LineContent";
import HighlightSelected from "./HighlightSelected";

// Thai keyboard equivalents of "r"/"R" that trigger the scope-block popup
const POPUP_KEYS = new Set(["r", "R", "พ", "ฑ"]);

interface FileViewerProps {
  lineInfo: LineInfo[];
  highlightedLine: number | null;
  showRuler: boolean;
  altHeld: boolean;
  onClear: () => void;
  onToggleLine: (index: number) => void;
  onToggleHighlight: (index: number) => void;
}

export default function FileViewer({
  lineInfo,
  highlightedLine,
  showRuler,
  altHeld,
  onClear,
  onToggleLine,
  onToggleHighlight,
}: FileViewerProps) {
  return (
    <div style={styles.displayContainer}>
      <div style={styles.displayHeader}>
        <span>File Contents</span>
        <button onClick={onClear} style={styles.clearButton}>Clear</button>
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
                if (e.altKey) { onToggleLine(index); }
                if (e.button === 0 &&
                  !e.ctrlKey &&
                  !e.shiftKey &&
                  !e.altKey &&
                  !e.metaKey) { onToggleHighlight(index); }
              }}
              onKeyDown={(e) => { if (POPUP_KEYS.has(e.key)) onToggleLine(index); }}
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
                onClick={marker ? (e) => { e.stopPropagation(); onToggleLine(index); } : undefined}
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
  );
}
