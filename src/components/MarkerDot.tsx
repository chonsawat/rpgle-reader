import { memo } from "react";
import type { CSSProperties, MouseEventHandler } from "react";
import { MARKER_COLOR, styles } from "../styles";

interface MarkerDotProps {
  visible: boolean;
  color?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLDivElement>;
}

/** จุดกลมแสดง marker (IF/ELSE/END เป็นต้น) */
const MarkerDot = memo(function MarkerDot({
  visible,
  color = MARKER_COLOR,
  style: extraStyle,
  onClick,
}: MarkerDotProps) {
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
});

export default MarkerDot;
