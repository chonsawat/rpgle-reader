import type { ReactNode } from "react";
import type { CallMap, IndexedLineInfo, LineInfo, MainFlowEntry } from "../types/rpgle";
import { MARKER_COLOR, styles } from "../styles";

interface OutlinePanelProps {
  lineInfo: LineInfo[];
  highlightedLine: number | null;
  mainFlow: MainFlowEntry[];
  callMap: CallMap;
  subroutineIndex: IndexedLineInfo[];
  onToggleHighlight: (index: number) => void;
}

export default function OutlinePanel({
  lineInfo,
  highlightedLine,
  mainFlow,
  callMap,
  subroutineIndex,
  onToggleHighlight,
}: OutlinePanelProps) {
  // mainFlow แสดงเฉพาะ calleeName ที่ไม่ซ้ำกัน (เก็บรายการแรก ตัวซ้ำถูกละทิ้ง)
  const uniqueMainFlow = mainFlow.filter(
    (entry, idx) => mainFlow.findIndex((e) => e.calleeName === entry.calleeName) === idx,
  );

  // ตรวจว่า srName อยู่ใน subtree ของ rootSr ใน callMap หรือไม่ (cycle-safe)
  const srIsDescendant = (target: string, rootSr: string, visited: Set<string> = new Set()): boolean => {
    if (visited.has(rootSr)) return false;
    visited.add(rootSr);
    const callees = callMap[rootSr] ?? [];
    if (callees.includes(target)) return true;
    return callees.some((c) => srIsDescendant(target, c, visited));
  };

  // render ต้นไม้ EXSR แบบ recursive ให้ depth ใดก็ได้
  const renderCallTree = (
    srName: string,
    depth: number,
    activePath: string[],
    visited: Set<string> = new Set(),
  ): ReactNode => {
    if (visited.has(srName)) return null;
    visited.add(srName);
    const callees = callMap[srName] ?? [];
    if (callees.length === 0) return null;
    return callees.map((callee) => {
      const calleeInfo = subroutineIndex.find((s) => s.subRoutineName === callee);
      const isOnPath = activePath.includes(callee);
      const indent = depth * 1.5;
      const childStyle = isOnPath
        ? { ...styles.outlineItem, paddingLeft: `${indent}rem`, fontSize: "0.8rem", fontWeight: "700", color: MARKER_COLOR, borderLeft: `3px solid ${MARKER_COLOR}` }
        : { ...styles.outlineItem, paddingLeft: `${indent}rem`, color: "#57606a", fontSize: "0.8rem" };
      return (
        <div key={`${srName}-${callee}-${depth}`}>
          <button
            style={childStyle}
            onClick={() => {
              if (calleeInfo) {
                const el = document.querySelector(`[data-line-index="${calleeInfo.lineIndex}"]`);
                if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                onToggleHighlight(calleeInfo.lineIndex);
              }
            }}
          >
            {"↳ " + callee}
          </button>
          {renderCallTree(callee, depth + 1, activePath, new Set(visited))}
        </div>
      );
    });
  };

  // คำนวณ active path: ชุด SR names ที่เป็น ancestor ของ activeSr รวมถึง activeSr เอง
  let activeSr: string | null = null;
  let activeMainIdx: number | null = null;

  if (highlightedLine !== null && lineInfo[highlightedLine]) {
    const info = lineInfo[highlightedLine];
    if (info.subRoutineName !== "") {
      activeSr = info.subRoutineName;
    } else {
      // Main scope — หา uniqueMainFlow entry ที่ lineIndex ≤ highlightedLine ที่ใกล้ที่สุด
      let best = -1;
      uniqueMainFlow.forEach((entry, i) => {
        if (entry.lineIndex <= highlightedLine && entry.lineIndex > (best === -1 ? -1 : uniqueMainFlow[best].lineIndex)) {
          best = i;
        }
      });
      activeMainIdx = best === -1 ? null : best;
    }
  }

  // สร้าง activePath: path ทั้งหมดจาก top-level SR ลงถึง activeSr
  const buildActivePath = (rootSr: string): string[] => {
    if (activeSr === null) return [];
    if (rootSr === activeSr) return [rootSr];
    const dfs = (sr: string, path: string[], visited: Set<string> = new Set()): string[] | null => {
      if (visited.has(sr)) return null;
      visited.add(sr);
      if (sr === activeSr) return path;
      for (const c of (callMap[sr] ?? [])) {
        const found = dfs(c, [...path, c], visited);
        if (found) return found;
      }
      return null;
    };
    return dfs(rootSr, [rootSr]) ?? [];
  };

  const activeMainCallee = activeMainIdx !== null ? uniqueMainFlow[activeMainIdx].calleeName : null;

  return (
    <div
      style={{
        ...styles.outlinePanel,
        top: "2.5rem",
        right: "1.5rem",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <div style={{ ...styles.outlinePanelHeader, flexShrink: 0 }}>Main Flow</div>
      <div style={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
        {highlightedLine === null ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            Click a line to trace flow naja
          </div>
        ) : uniqueMainFlow.length === 0 ? (
          <div style={{ padding: "0.5rem 0.75rem", color: "#57606a", fontSize: "0.85rem" }}>
            No EXSR calls in Main scope
          </div>
        ) : (
          uniqueMainFlow.map(({ lineIndex, calleeName }, idx) => {
            const topOnPath = activeSr !== null
              ? calleeName === activeSr || srIsDescendant(activeSr, calleeName)
              : activeMainCallee === calleeName;
            const activePath = topOnPath ? buildActivePath(calleeName) : [];
            const topStyle = topOnPath
              ? { ...styles.outlineItem, fontWeight: "700", color: MARKER_COLOR, borderLeft: `3px solid ${MARKER_COLOR}` }
              : styles.outlineItem;

            return (
              <div key={idx} style={{ borderBottom: "1px solid #f0f0f0" }}>
                <button
                  style={topStyle}
                  onClick={() => {
                    const el = document.querySelector(`[data-line-index="${lineIndex}"]`);
                    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                    onToggleHighlight(lineIndex);
                  }}
                >
                  {calleeName}
                </button>
                {renderCallTree(calleeName, 1, activePath)}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
