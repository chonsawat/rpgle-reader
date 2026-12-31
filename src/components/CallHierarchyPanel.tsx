import { memo } from "react";
import type { CallMap, IndexedLineInfo, SubroutineLineMap } from "../types/rpgle";
import { styles } from "../styles";

interface CallHierarchyPanelProps {
  fileName: string;
  subroutineIndex: IndexedLineInfo[];
  subroutineLineMap: SubroutineLineMap;
  callMap: CallMap;
  onJumpToLine: (index: number) => void;
}

const CallHierarchyPanel = memo(function CallHierarchyPanel({
  fileName,
  subroutineIndex,
  subroutineLineMap,
  callMap,
  onJumpToLine,
}: CallHierarchyPanelProps) {
  return (
    <div
      style={{
        ...styles.outlinePanel,
        top: "2.5rem",
        left: "1.5rem",
        right: "auto",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ ...styles.outlinePanelHeader, flexShrink: 0 }}>Call Hierarchy (Subroutine)</div>
      <div
        style={{
          ...styles.outlinePanelHeader,
          backgroundColor: "#111",
          color: "#cccccc",
          flexShrink: 0,
        }}
      >
        {fileName}
      </div>
      <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
        {subroutineIndex.length === 0 ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            No subroutines found
          </div>
        ) : (
          subroutineIndex.map((info) => (
            <div key={info.lineIndex} style={{ borderBottom: "1px solid #f0f0f0" }}>
              <button
                style={styles.outlineItem}
                onClick={() => onJumpToLine(info.lineIndex)}
              >
                {info.subRoutineName}
              </button>
              {(callMap[info.subRoutineName] || []).map((callee) => {
                const calleeLineIndex = subroutineLineMap[callee];
                return (
                  <button
                    key={callee}
                    style={{ ...styles.outlineItem, paddingLeft: "1.5rem", color: "#57606a", fontSize: "0.8rem" }}
                    onClick={() => {
                      if (calleeLineIndex !== undefined) {
                        onJumpToLine(calleeLineIndex);
                      }
                    }}
                  >
                    ↳ {callee}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
});

export default CallHierarchyPanel;
