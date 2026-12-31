import { memo } from "react";
import type { CSSProperties, ReactNode } from "react";
import { styles } from "../styles";

interface LineContentProps {
  colorScope: number;
  text: string;
  marker: boolean;
  pre?: CSSProperties;
  backgroundColor: string;
  searchHighlight?: string;
}

/** แยกข้อความเพื่อครอบคำค้นหาด้วย <mark> เฉพาะบรรทัดที่มองเห็น */
function renderHighlightedText(text: string, query: string): ReactNode {
  if (!query) return text;
  const upperQuery = query.toUpperCase();
  const qLen = upperQuery.length;
  let pos = text.indexOf(upperQuery);
  if (pos === -1) return text;

  const parts: ReactNode[] = [];
  let lastEnd = 0;
  let key = 0;
  while (pos !== -1) {
    if (pos > lastEnd) {
      parts.push(text.slice(lastEnd, pos));
    }
    parts.push(
      <mark key={key} style={styles.searchMark}>
        {text.slice(pos, pos + qLen)}
      </mark>
    );
    key += 1;
    lastEnd = pos + qLen;
    pos = text.indexOf(upperQuery, lastEnd);
  }
  if (lastEnd < text.length) {
    parts.push(text.slice(lastEnd));
  }
  return parts;
}

/** DBGxxx badge + line text, ใช้ร่วมกันทั้ง main list และ popup */
const LineContent = memo(function LineContent({
  colorScope,
  text,
  marker,
  pre,
  backgroundColor,
  searchHighlight = "",
}: LineContentProps) {
  const bold: CSSProperties = { fontWeight: marker ? "bold" : "normal" };
  const preStyle = pre || styles.textArea;
  return (
    <>
      <pre style={{ ...preStyle, ...bold, height: "100%", paddingLeft: "6px", paddingRight: "6px", borderRadius: "6px", backgroundColor, paddingTop: "0px", paddingBottom: "0px" }}>
        DBG{String(colorScope).padStart(3, "0")}
      </pre>
      <pre style={{ ...preStyle, ...bold, flex: 1, height: "100%", backgroundColor, marginLeft: "1rem", paddingLeft: "0.5rem", paddingTop: "0px", paddingBottom: "0px", marginRight: "0.5rem" }}>
        {renderHighlightedText(text, searchHighlight)}
      </pre>
    </>
  );
});

export default LineContent;
