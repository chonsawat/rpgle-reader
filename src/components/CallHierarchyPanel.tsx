import { memo, useMemo } from "react";
import type { CallMap, IndexedLineInfo, SubroutineLineMap } from "../types/rpgle";
import { styles } from "../styles";

interface CallHierarchyPanelProps {
  fileName: string;
  subroutineIndex: IndexedLineInfo[];
  subroutineLineMap: SubroutineLineMap;
  callMap: CallMap;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onJumpToLine: (index: number) => void;
}

const CallHierarchyPanel = memo(function CallHierarchyPanel({
  fileName,
  subroutineIndex,
  subroutineLineMap,
  callMap,
  searchQuery,
  onSearchQueryChange,
  onJumpToLine,
}: CallHierarchyPanelProps) {
  const normalizedQuery = searchQuery.trim().toUpperCase();

  const filteredSubroutines = useMemo(() => {
    if (!normalizedQuery) {
      return subroutineIndex.map((info) => ({
        info,
        callees: callMap[info.subRoutineName] || [],
      }));
    }

    return subroutineIndex
      .map((info) => {
        const allCallees = callMap[info.subRoutineName] || [];
        const parentMatches = info.subRoutineName.toUpperCase().includes(normalizedQuery);
        const matchingCallees = allCallees.filter((callee) =>
          callee.toUpperCase().includes(normalizedQuery),
        );

        if (parentMatches) {
          return { info, callees: allCallees };
        }
        if (matchingCallees.length > 0) {
          return { info, callees: matchingCallees };
        }
        return null;
      })
      .filter((entry): entry is { info: IndexedLineInfo; callees: string[] } => entry !== null);
  }, [subroutineIndex, callMap, normalizedQuery]);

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
      <div style={styles.searchBarRow}>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Search subroutine..."
          style={{ ...styles.searchInput, flex: 1, minWidth: 0, width: "auto", fontSize: "0.8rem", padding: "0.25rem 0.5rem" }}
          aria-label="Search call hierarchy"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchQueryChange("")}
            style={{ ...styles.popupClose, fontSize: "0.85rem", padding: "0 0.15rem" }}
            aria-label="Clear call hierarchy search"
            title="Clear search"
          >
            ✕
          </button>
        )}
      </div>
      <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
        {subroutineIndex.length === 0 ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            No subroutines found
          </div>
        ) : filteredSubroutines.length === 0 ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            No matching subroutines
          </div>
        ) : (
          filteredSubroutines.map(({ info, callees }) => (
            <div key={info.lineIndex} style={{ borderBottom: "1px solid #f0f0f0" }}>
              <button
                style={styles.outlineItem}
                onClick={() => onJumpToLine(info.lineIndex)}
              >
                {info.subRoutineName}
              </button>
              {callees.map((callee) => {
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
