import type { CallMap, IndexedLineInfo } from "../types/rpgle";
import { styles } from "../styles";

interface CallHierarchyPanelProps {
  fileName: string;
  subroutineIndex: IndexedLineInfo[];
  callMap: CallMap;
  onToggleHighlight: (index: number) => void;
}

export default function CallHierarchyPanel({
  fileName,
  subroutineIndex,
  callMap,
  onToggleHighlight,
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
                onClick={() => {
                  const el = document.querySelector(`[data-line-index="${info.lineIndex}"]`);
                  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                  onToggleHighlight(info.lineIndex);
                }}
              >
                {info.subRoutineName}
              </button>
              {(callMap[info.subRoutineName] || []).map((callee) => {
                const calleeInfo = subroutineIndex.find((s) => s.subRoutineName === callee);
                return (
                  <button
                    key={callee}
                    style={{ ...styles.outlineItem, paddingLeft: "1.5rem", color: "#57606a", fontSize: "0.8rem" }}
                    onClick={() => {
                      if (calleeInfo) {
                        const el = document.querySelector(`[data-line-index="${calleeInfo.lineIndex}"]`);
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                        onToggleHighlight(calleeInfo.lineIndex);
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
}
