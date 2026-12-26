import { MARKER_COLOR, styles } from "../styles";

/** Highlight bar shown on the right side of a selected line */
export default function HighlightSelected({ visible, color = MARKER_COLOR }) {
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
}
