import type {
  CallMap,
  DmlLineEntry,
  IndexedLineInfo,
  LineInfo,
  MainFlowEntry,
  ParsedFileData,
  SubroutineLineMap,
} from "../types/rpgle";
import { safeSubstrRune } from "./rpgle";

interface OperatorKind {
  marker: boolean;
  isOpenMarker: boolean;
  isCloseMarker: boolean;
  scopeDelta: -1 | 0 | 1;
}

export interface PopupRange {
  start: number;
  end: number;
  endsrSrName: string;
}

const DML_REGEX = /^(WRITE|UPDATE|DELETE)/;
const EXSR_REGEX = /^EXSR/;

function randomHslColor(): string {
  const h = Math.floor(Math.random() * 360);
  return `hsl(${h}, 70%, 45%)`;
}

/** ส่งคืนสีพื้นหลัง RGBA ตาม colorScope (scope 0 → ไม่มีสี) */
function scopeBackground(colorScope: number): string {
  if (colorScope === 0) return "";
  const grey = 255 - ((colorScope % 17) + 1) * 15;
  const blue = 250 - Math.floor(colorScope / 17) * 50;
  return `rgba(${grey}, ${grey}, ${blue}, 1)`;
}

/** ตรวจสอบว่าสีพื้นหลังมืดพอที่ควรใช้ตัวอักษรสีขาว */
export function isDarkColor(grey: number, blue: number): boolean {
  // สูตรคำนวณความสว่าง: (r * 299 + g * 587 + b * 114) / 1000
  // เนื่องจาก r และ g มีค่าเท่ากับ grey จึงยุบสูตรได้เป็น:
  const brightness = (grey * 886 + blue * 114) / 1000;

  // ถ้าน้อยกว่า 128 แปลว่าสีมืด -> ควรใช้ตัวหนังสือสีขาว
  // console.log("bright: " + brightness);

  return brightness < 170;
}

/** ตรวจสอบ prefix ของ operator โดยไม่สนใจตัวอักษรตามหลัง */
function opIs(operator: string, ...keywords: string[]): boolean {
  return keywords.some((kw) => safeSubstrRune(operator, 0, kw.length) === kw);
}

/**
 * จำแนกประเภทของ operator และส่งคืน descriptor ที่บอกว่า scope เปลี่ยนอย่างไร
 * scopeDelta: +1 = เปิด scope, -1 = ปิด scope, 0 = ไม่เปลี่ยน
 */
function classifyOperator(operator: string): OperatorKind {
  if (opIs(operator, "IF", "DO", "FOR", "MONITOR", "SELECT"))
    return { marker: true, isOpenMarker: true, isCloseMarker: false, scopeDelta: +1 };
  if (opIs(operator, "END") && !opIs(operator, "ENDSR", "ENDCS"))
    return { marker: true, isOpenMarker: false, isCloseMarker: true, scopeDelta: -1 };
  if (opIs(operator, "ELSE", "WHEN", "OTHER"))
    return { marker: true, isOpenMarker: false, isCloseMarker: false, scopeDelta: 0 };
  return { marker: false, isOpenMarker: false, isCloseMarker: false, scopeDelta: 0 };
}

// ---------------------------------------------------------------------------
// Single-pass RPGLE parsing & indexing
// ---------------------------------------------------------------------------

/** แปลงเนื้อหาไฟล์ RPGLE เป็นข้อมูลบรรทัดและ index ทั้งหมดในการวนรอบเดียว */
export function parseRpgle(fileText: string): ParsedFileData {
  const normalized = fileText ? fileText.replace(/\r\n?/g, "\n") : "";
  const lines = normalized ? normalized.split("\n") : [];

  let scope = 0;
  let subRoutineName = "";
  let subRoutineColor = "";
  let subRoutineEndColor = ""; // held for one line so the ENDSR row gets its colour
  let maxLineLength = 0;

  const lineInfo: LineInfo[] = new Array(lines.length);
  const subroutineIndex: IndexedLineInfo[] = [];
  const subroutineLineMap: SubroutineLineMap = {};
  const dmlLines: DmlLineEntry[] = [];
  const callMap: CallMap = {};
  const mainFlow: MainFlowEntry[] = [];
  const seenMainCallees = new Set<string>();

  for (let i = 0; i < lines.length; i += 1) {
    const text = lines[i].toUpperCase();
    if (text.length > maxLineLength) {
      maxLineLength = text.length;
    }

    let marker = false;
    let isOpenMarker = false;
    let isCloseMarker = false;
    let colorScope = scope;

    const isLongEnough = text.length > 25;
    const isComment = safeSubstrRune(text, 6, 1) === "*";

    let operator = "";
    if (isLongEnough && !isComment) {
      operator = safeSubstrRune(text, 25, 10).trim();
      const kind = classifyOperator(operator);

      marker = kind.marker;
      isOpenMarker = kind.isOpenMarker;
      isCloseMarker = kind.isCloseMarker;

      if (kind.scopeDelta === +1) { scope += 1; colorScope = scope; }   // open: colorScope snaps to new (deeper) scope
      if (kind.scopeDelta === -1) { colorScope = scope; scope -= 1; }   // close: colorScope stays at pre-decrement scope

      if (opIs(operator, "BEGSR")) {
        subRoutineName = safeSubstrRune(text, 11, 10).trim();
        subRoutineColor = randomHslColor();
      }

      if (opIs(operator, "ENDSR")) {
        subRoutineEndColor = subRoutineColor;
        subRoutineName = "";
        subRoutineColor = "";
      }
    }

    // The ENDSR row inherits the subroutine colour for its left bar; then it is cleared.
    const lineSubRoutineColor = subRoutineColor || subRoutineEndColor;
    subRoutineEndColor = "";

    const info: LineInfo = {
      text,
      colorScope,
      backgroundColor: scopeBackground(colorScope),
      marker,
      isOpenMarker,
      isCloseMarker,
      subRoutineName,
      subRoutineColor: lineSubRoutineColor,
      operator,
    };

    lineInfo[i] = info;

    if (operator !== "") {
      if (operator === "BEGSR") {
        subroutineIndex.push({ ...info, lineIndex: i });
        if (!(subRoutineName in callMap)) {
          callMap[subRoutineName] = [];
        }
        if (!(subRoutineName in subroutineLineMap)) {
          subroutineLineMap[subRoutineName] = i;
        }
      }

      if (DML_REGEX.test(operator)) {
        const factor2 = safeSubstrRune(text, 35, 10).trim();
        dmlLines.push({ ...info, lineIndex: i, factor2 });
      }

      if (EXSR_REGEX.test(operator)) {
        const target = safeSubstrRune(text, 35, 10).trim();
        if (subRoutineName !== "") {
          if (target) {
            if (!callMap[subRoutineName]) {
              callMap[subRoutineName] = [];
            }
            if (!callMap[subRoutineName].includes(target)) {
              callMap[subRoutineName].push(target);
            }
          }
        } else if (!seenMainCallees.has(target)) {
          seenMainCallees.add(target);
          mainFlow.push({ lineIndex: i, calleeName: target, children: [] });
        }
      }
    }
  }

  for (let i = 0; i < mainFlow.length; i += 1) {
    const entry = mainFlow[i];
    entry.children = callMap[entry.calleeName] ?? [];
  }

  return {
    lineInfo,
    subroutineIndex,
    subroutineLineMap,
    dmlLines,
    callMap,
    mainFlow,
    maxLineLength,
  };
}

// ---------------------------------------------------------------------------
// Popup block selection
// ---------------------------------------------------------------------------

/**
 * ส่งคืน index start/end ของ block ที่จะแสดงใน popup
 *
 * Case A (colorScope > 0)      — เดินหา isOpenMarker/isCloseMarker ที่ colorScope === base
 * Case B (scope 0, inside SR)  — จำกัดในช่วง BEGSR…ENDSR
 * Case C (scope 0, Main)       — เดินออกตราบที่ไม่เข้า subroutine อื่น
 */
export function getPopupRange(lineInfo: LineInfo[], clickedIndex: number): PopupRange {
  const clicked = lineInfo[clickedIndex];
  const base = Math.max(0, clicked.colorScope);
  let start = clickedIndex;
  let end = clickedIndex;

  // Detect ENDSR: subRoutineName is cleared but subRoutineColor is still set
  const isEndsrLine =
    clicked.subRoutineName === "" &&
    clicked.subRoutineColor !== "" &&
    clickedIndex > 0 &&
    lineInfo[clickedIndex - 1].subRoutineName !== "";

  const endsrSrName = isEndsrLine
    ? lineInfo[clickedIndex - 1].subRoutineName
    : "";

  if (base > 0) {
    // Case A — walk to the nearest open/close boundary at exactly colorScope === base.
    // If the clicked line itself is the opener/closer, it is already the boundary — don't walk past it.
    if (!clicked.isOpenMarker) {
      while (start > 0) {
        const prev = lineInfo[start - 1];
        if (prev.colorScope < base) break;          // stepped outside the enclosing block
        if (prev.colorScope === base && prev.isOpenMarker) { start--; break; } // found this block's opener
        start--;
      }
    }
    if (!clicked.isCloseMarker) {
      while (end < lineInfo.length - 1) {
        const next = lineInfo[end + 1];
        if (next.colorScope < base) break;          // stepped outside the enclosing block
        if (next.colorScope === base && next.isCloseMarker) { end++; break; } // found this block's closer
        end++;
      }
    }
  } else if (clicked.subRoutineName !== "" || isEndsrLine) {
    // Case B
    const srTarget = clicked.subRoutineName || endsrSrName;
    while (start > 0 && lineInfo[start - 1].subRoutineName === srTarget) start--;
    while (
      end < lineInfo.length - 1 &&
      (lineInfo[end + 1].subRoutineName === srTarget ||
        (lineInfo[end].subRoutineName === srTarget &&
          lineInfo[end + 1].subRoutineColor !== ""))
    ) end++;
  } else {
    // Case C — Main scope; include higher-DBG lines nested inside Main
    const notInSubroutine = (i: number): boolean =>
      lineInfo[i].subRoutineName === "" && lineInfo[i].subRoutineColor === "";
    while (start > 0 && notInSubroutine(start - 1)) start--;
    while (end < lineInfo.length - 1 && notInSubroutine(end + 1)) end++;
  }

  return { start, end, endsrSrName };
}

