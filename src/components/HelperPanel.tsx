import { styles } from "../styles";

interface HelperPanelProps {
  onClose: () => void;
}

export default function HelperPanel({ onClose }: HelperPanelProps) {
  return (
    <div style={styles.helperOverlay} onClick={onClose}>
      <div style={styles.helperPanel} onClick={(e) => e.stopPropagation()}>
        <div style={{ ...styles.outlinePanelHeader, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Keyboard Shortcuts</span>
          <button onClick={onClose} style={styles.popupClose} aria-label="Close">✕</button>
        </div>
        <div style={{ overflow: "auto", height: "calc(50vh - 2.5rem)" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
            <tbody>
              {[
                ["Ctrl / Cmd + F", "Open search popup"],
                ["Alt + Click", "Open scope-block popup"],
                ["r / R", "Open popup on focused line"],
                ["s / S", "Scroll popup to highlighted line"],
                ["h / H", "Toggle helper panel"],
                ["Delete", "Clear loaded file"],
                ["Click marker dot", "Open popup on that line"],
                ["Escape", "Close popup / search / helper"],
                ["Click overlay", "Close popup / search / helper"],
                ["Click ✕", "Close popup / search / helper"],
                ["Click line", "Highlight line"],
                ["Click same line", "Remove highlight"],
              ].map(([key, desc]) => (
                <tr key={key} style={{ borderBottom: "1px solid #f0f0f0" }}>
                  <td style={{ padding: "0.5rem 1rem", fontFamily: "monospace", color: "#3b5bdb", whiteSpace: "nowrap", fontWeight: "600" }}>{key}</td>
                  <td style={{ padding: "0.5rem 1rem", color: "#444" }}>{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
