import type { PopupLine } from "../types/rpgle";
import { MARKER_COLOR, styles } from "../styles";
import SubroutineBar from "./SubroutineBar";
import MarkerDot from "./MarkerDot";
import LineContent from "./LineContent";
import HighlightSelected from "./HighlightSelected";

interface ScopePopupProps {
  popupBase: number;
  popupLines: PopupLine[];
  highlightedLine: number | null;
  onClose: () => void;
}

export default function ScopePopup({ popupBase, popupLines, highlightedLine, onClose }: ScopePopupProps) {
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

        <div style={styles.popupContent}>
          {popupLines.map((line) => {
            const markerColor = line.popupColorScope === line.colorScope
              ? MARKER_COLOR
              : "transparent";
            return (
              <div key={line.index} style={styles.popupRow} className="popupRow">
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
  );
}
