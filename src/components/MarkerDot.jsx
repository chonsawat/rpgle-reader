import { MARKER_COLOR, styles } from "../styles";

/** จุดกลมแสดง marker (IF/ELSE/END เป็นต้น) */
export default function MarkerDot({ visible, color = MARKER_COLOR, style: extraStyle, onClick }) {
  return (
    <div
      className="markerDot"
      onClick={onClick}
      style={{
        ...styles.markerDot,
        backgroundColor: visible ? color : "transparent",
        cursor: onClick ? "pointer" : "default",
        ...extraStyle,
      }}
    />
  );
}
