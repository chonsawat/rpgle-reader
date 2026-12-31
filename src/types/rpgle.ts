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

export interface DmlLineEntry extends IndexedLineInfo {
  factor2: string;
}

export interface PopupLine extends LineInfo {
  index: number;
  popupColorScope: number;
  popupSubRoutine: string;
}

export type CallMap = Record<string, string[]>;

export type SubroutineLineMap = Record<string, number>;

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

export interface ParsedFileData {
  lineInfo: LineInfo[];
  subroutineIndex: IndexedLineInfo[];
  subroutineLineMap: SubroutineLineMap;
  dmlLines: DmlLineEntry[];
  callMap: CallMap;
  mainFlow: MainFlowEntry[];
  maxLineLength: number;
}

export interface ParseWorkerRequest {
  jobId: number;
  file: File;
}

export type ParseWorkerResponse =
  | { jobId: number; ok: true; data: ParsedFileData }
  | { jobId: number; ok: false; error: string };
