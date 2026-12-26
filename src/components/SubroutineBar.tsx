import { styles } from "../styles";

interface SubroutineBarProps {
  color: string;
}

/** แถบสีซ้ายสำหรับแสดง subroutine */
export default function SubroutineBar({ color }: SubroutineBarProps) {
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
