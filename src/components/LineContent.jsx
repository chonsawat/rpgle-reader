import { styles } from "../styles";

/** DBGxxx badge + line text, ใช้ร่วมกันทั้ง main list และ popup */
export default function LineContent({ colorScope, text, marker, pre, backgroundColor }) {
  const bold = { fontWeight: marker ? "bold" : "normal" };
  const preStyle = pre || styles.textArea;
  return (
    <>
      <pre style={{ ...preStyle, ...bold, padding: "2px", paddingLeft: "4px", paddingRight: "4px", borderRadius: "6px", backgroundColor }}>
        DBG{String(colorScope).padStart(3, "0")}
      </pre>
      <pre style={{ ...preStyle, ...bold, flex: 1, width: "100%", height: "100%", backgroundColor, marginLeft: "1rem", paddingLeft: "0.5rem", paddingTop: "2px", paddingBottom: "2px", marginRight: "0.5rem" }}>
        {text}
      </pre>
    </>
  );
}
