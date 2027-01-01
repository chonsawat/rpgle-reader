import { memo } from "react";
import type { CSSProperties } from "react";
import { styles } from "../styles";
import { isDarkColor } from "../utils/parser";

interface LineContentProps {
  colorScope: number;
  text: string;
  marker: boolean;
  pre?: CSSProperties;
  backgroundColor: string;
}

/** DBGxxx badge + line text, ใช้ร่วมกันทั้ง main list และ popup */
const LineContent = memo(function LineContent({
  colorScope,
  text,
  marker,
  pre,
  backgroundColor,
}: LineContentProps) {
  const bold: CSSProperties = { fontWeight: marker ? "bold" : "normal" };
  const preStyle = pre || styles.textArea;
  let shadowColor: CSSProperties = {};
  let textColor: CSSProperties = {};
  if (backgroundColor) {
    shadowColor = {
      // boxShadow: `0 0.05rem 0 ${backgroundColor}`, 
      outline: `0.01rem solid ${backgroundColor}`,
      mixBlendMode: "multiply"
    };
    const rgbMatch = backgroundColor.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch && isDarkColor(Number(rgbMatch[1]), Number(rgbMatch[3]))) {
      textColor = { color: "#ffffffc9" };
    }
  }

  return (
    <>
      <pre style={{ ...preStyle, ...bold, ...shadowColor, ...textColor, paddingLeft: "6px", paddingRight: "6px", paddingTop: "4px", paddingBottom: "4px", borderRadius: "6px", backgroundColor }}>
        DBG{String(colorScope).padStart(3, "0")}
      </pre>
      <pre style={{ ...preStyle, ...bold, ...shadowColor, ...textColor, flex: 1, height: "100%", backgroundColor, marginLeft: "1rem", paddingLeft: "0.5rem", marginRight: "0.5rem", paddingTop: "0px", paddingBottom: "0px" }}>
        {text}
      </pre>
    </>
  );
});

export default LineContent;
