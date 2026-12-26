import { styles } from "../styles";

/** แถบสีซ้ายสำหรับแสดง subroutine */
export default function SubroutineBar({ color }) {
  return (
    <div
      className="subroutineMarker"
      style={{
        ...styles.subRoutineBar,
        backgroundColor: color || "transparent",
        borderRadius: color ? "0px" : "50%",
      }}
    />
  );
}
