import { memo } from "react";
import type { DmlLineEntry } from "../types/rpgle";
import { styles } from "../styles";

interface DmlPanelProps {
  dmlLines: DmlLineEntry[];
  onJumpToLine: (index: number) => void;
}

const DmlPanel = memo(function DmlPanel({ dmlLines, onJumpToLine }: DmlPanelProps) {
  return (
    <div
      style={{
        ...styles.outlinePanel,
        top: "auto",
        bottom: "2rem",
        right: "1.5rem",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ ...styles.outlinePanelHeader, flexShrink: 0 }}>DML Operations</div>
      <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
        {dmlLines.length === 0 ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            No WRITE / UPDATE / DELETE found
          </div>
        ) : (
          dmlLines.map((info) => (
            <button
              key={info.lineIndex}
              style={styles.outlineItem}
              onClick={() => onJumpToLine(info.lineIndex)}
            >
              <span style={{ color: "#57606a", fontSize: "0.8rem", display: "block" }}>
                #{String(info.lineIndex + 1).padStart(4, "0")}
              </span>
              <span style={{ fontWeight: "600", display: "block" }}>{info.operator}</span>
              {info.factor2 && (
                <span style={{ color: "#57606a", fontSize: "0.8rem", display: "block" }}>{info.factor2}</span>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
});

export default DmlPanel;
