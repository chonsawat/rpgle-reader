export interface LineInfo {
  text: string;
  colorScope: number;
  backgroundColor: string;
  marker: boolean;
  isOpenMarker: boolean;
  isCloseMarker: boolean;
  subRoutineName: string;
  subRoutineColor: string;
  operator: string;
}

export interface IndexedLineInfo extends LineInfo {
  lineIndex: number;
}

export interface PopupLine extends LineInfo {
  index: number;
  popupColorScope: number;
  popupSubRoutine: string;
}

export type CallMap = Record<string, string[]>;

export interface MainFlowEntry {
  lineIndex: number;
  calleeName: string;
  children: string[];
}

export interface SelectedLine {
  index: number;
}

/** โหมดการค้นหาใน SearchPopup (พร้อมขยายเพิ่ม filter ในอนาคต) */
export type SearchMode = "all";

/** ช่วงบรรทัดที่รวม context (-2/+2) ของผลลัพธ์การค้นหาที่ซ้อนหรือติดกัน */
export interface SearchSnippet {
  start: number;
  end: number;
  matchIndices: number[];
}
