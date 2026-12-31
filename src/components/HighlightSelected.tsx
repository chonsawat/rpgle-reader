import { memo } from "react";
import { MARKER_COLOR, styles } from "../styles";

interface HighlightSelectedProps {
  visible: boolean;
  color?: string;
}

/** Highlight bar shown on the right side of a selected line */
const HighlightSelected = memo(function HighlightSelected({
  visible,
  color = MARKER_COLOR,
}: HighlightSelectedProps) {
  return (
    <div
      style={{
        ...styles.subRoutineBar,
        backgroundColor: visible ? color : "transparent",
        borderRadius: visible ? "0px" : "50%",
        marginLeft: "auto",
        marginRight: "0.25rem",
      }}
    />
  );
});

export default HighlightSelected;
