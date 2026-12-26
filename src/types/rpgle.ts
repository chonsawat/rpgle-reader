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
