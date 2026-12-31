import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import type { ChangeEvent } from "react";
import { styles } from "./styles";
import { getPopupRange } from "./utils/parser";
import type {
  ParsedFileData,
  ParseWorkerRequest,
  ParseWorkerResponse,
  PopupLine,
  SearchMode,
  SelectedLine,
} from "./types/rpgle";
import FileUpload from "./components/FileUpload";
import FileViewer from "./components/FileViewer";
import type { FileViewerHandle } from "./components/FileViewer";
import ScopePopup from "./components/ScopePopup";
import SearchPopup from "./components/SearchPopup";
import HelperPanel from "./components/HelperPanel";
import FabGroup from "./components/FabGroup";
import OutlinePanel from "./components/OutlinePanel";
import DmlPanel from "./components/DmlPanel";
import CallHierarchyPanel from "./components/CallHierarchyPanel";
import "./App.css";

const ALLOWED_FILE_REGEX = /(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i;

interface PopupData {
  popupLines: PopupLine[];
  popupBase: number;
  maxLineLength: number;
}

const EMPTY_POPUP: PopupData = {
  popupLines: [],
  popupBase: 0,
  maxLineLength: 0,
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable;
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  const [parsed, setParsed] = useState<ParsedFileData | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [selectedLine, setSelectedLine] = useState<SelectedLine | null>(null);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const [showOutline, setShowOutline] = useState<boolean>(true);
  const [showDmlFilter, setShowDmlFilter] = useState<boolean>(true);
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [showCallHierarchy, setShowCallHierarchy] = useState<boolean>(true);
  const [showHelper, setShowHelper] = useState<boolean>(false);
  const [showSearch, setShowSearch] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [callSearchQuery, setCallSearchQuery] = useState<string>("");
  const [searchMode] = useState<SearchMode>("all");

  const viewerRef = useRef<FileViewerHandle>(null);
  const workerRef = useRef<Worker | null>(null);
  const activeJobIdRef = useRef<number>(0);

  const hasFile = parsed !== null && parsed.lineInfo.length > 0;

  // ---- popup block (memoized) ----
  const { popupLines, popupBase, maxLineLength: popupMaxLineLength } = useMemo<PopupData>(() => {
    if (!parsed || !selectedLine || !parsed.lineInfo[selectedLine.index]) {
      return EMPTY_POPUP;
    }
    const { lineInfo } = parsed;
    const { start, end, endsrSrName } = getPopupRange(lineInfo, selectedLine.index);
    const clicked = lineInfo[selectedLine.index];

    let maxLen = 0;
    const lines: PopupLine[] = new Array(end - start + 1);
    for (let i = start; i <= end; i += 1) {
      const info = lineInfo[i];
      if (info.text.length > maxLen) {
        maxLen = info.text.length;
      }
      lines[i - start] = {
        ...info,
        index: i,
        popupColorScope: clicked.colorScope,
        popupSubRoutine: clicked.subRoutineName || endsrSrName,
      };
    }

    return {
      popupLines: lines,
      popupBase: Math.max(0, clicked.colorScope),
      maxLineLength: maxLen,
    };
  }, [parsed, selectedLine]);

  // ---- worker lifecycle ----
  const ensureWorker = useCallback((): Worker => {
    if (!workerRef.current) {
      const worker = new Worker(
        new URL("./workers/parseWorker.ts", import.meta.url),
        { type: "module" }
      );
      worker.onmessage = (event: MessageEvent<ParseWorkerResponse>) => {
        const response = event.data;
        if (response.jobId !== activeJobIdRef.current) return;
        setIsParsing(false);
        if (response.ok) {
          setParsed(response.data);
          setError("");
        } else {
          setParsed(null);
          setError(response.error);
        }
      };
      worker.onerror = () => {
        if (activeJobIdRef.current === 0) return;
        setIsParsing(false);
        setParsed(null);
        setError("Error reading file. Please try again.");
      };
      workerRef.current = worker;
    }
    return workerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearAll = useCallback(() => {
    activeJobIdRef.current += 1;
    setParsed(null);
    setFileName("");
    setError("");
    setIsParsing(false);
    setSelectedLine(null);
    setHighlightedLine(null);
    setShowOutline(true);
    setShowDmlFilter(true);
    setShowRuler(false);
    setShowCallHierarchy(true);
    setShowHelper(false);
    setShowSearch(false);
    setSearchQuery("");
    setCallSearchQuery("");
  }, []);

  // ---- keyboard / scroll effects ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "f" || e.key === "F")) {
        if (hasFile) {
          e.preventDefault();
          setShowSearch(true);
        }
        return;
      }
      if (e.key === "Escape") {
        // Priority: ScopePopup → SearchPopup → HelperPanel
        if (selectedLine) {
          setSelectedLine(null);
        } else if (showSearch) {
          setShowSearch(false);
        } else if (showHelper) {
          setShowHelper(false);
        }
        return;
      }
      if (e.key === "Alt") {
        viewerRef.current?.setAltHeldAttr(true);
      }
      if (e.key === "Delete" && hasFile && !isEditableTarget(e.target)) {
        clearAll();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Alt") {
        viewerRef.current?.setAltHeldAttr(false);
      }
    };
    const onBlur = () => {
      viewerRef.current?.setAltHeldAttr(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [hasFile, selectedLine, showSearch, showHelper, clearAll]);

  useEffect(() => {
    document.body.style.overflow = selectedLine || showSearch || showHelper ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [selectedLine, showSearch, showHelper]);

  // ---- stable handlers ----
  const toggleLine = useCallback(
    (index: number) =>
      setSelectedLine((prev) => (prev?.index === index ? null : { index })),
    []
  );

  const toggleHighlight = useCallback(
    (index: number) =>
      setHighlightedLine((prev) => (prev === index ? null : index)),
    []
  );

  const jumpToLine = useCallback((index: number) => {
    setHighlightedLine(index);
    viewerRef.current?.scrollToLine(index);
  }, []);

  const closePopup = useCallback(() => setSelectedLine(null), []);
  const closeHelper = useCallback(() => setShowHelper(false), []);
  const openSearch = useCallback(() => setShowSearch(true), []);
  const closeSearch = useCallback(() => setShowSearch(false), []);

  const toggleHelper = useCallback(() => setShowHelper((v) => !v), []);
  const toggleRuler = useCallback(() => setShowRuler((v) => !v), []);
  const toggleDmlFilter = useCallback(() => setShowDmlFilter((v) => !v), []);
  const toggleOutline = useCallback(() => setShowOutline((v) => !v), []);
  const toggleCallHierarchy = useCallback(() => setShowCallHierarchy((v) => !v), []);

  const handleFileUpload = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      clearAll();
      if (!file) return;

      if (!ALLOWED_FILE_REGEX.test(file.name)) {
        setError("Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle, .sqlrpgle)");
        return;
      }

      setFileName(file.name);
      setIsParsing(true);

      const jobId = activeJobIdRef.current + 1;
      activeJobIdRef.current = jobId;
      const worker = ensureWorker();
      const request: ParseWorkerRequest = { jobId, file };
      worker.postMessage(request);
    },
    [clearAll, ensureWorker]
  );

  // ---- render ----
  return (
    <div style={styles.container}>
      {!hasFile && !isParsing && (
        <header style={styles.header}>
          <h1 style={styles.title}>React File Text Viewer</h1>
          <p style={styles.subtitle}>Upload any plain text file to view its contents instantly.</p>
        </header>
      )}

      <main style={styles.main}>
        {!hasFile && !isParsing && (
          <FileUpload fileName={fileName} onFileUpload={handleFileUpload} />
        )}

        {isParsing && (
          <div style={styles.loadingBox} role="status" aria-live="polite">
            <span style={styles.spinner} />
            <span>Parsing {fileName}...</span>
          </div>
        )}

        {error && <div style={styles.errorBox}>{error}</div>}

        {hasFile && parsed && (
          <FileViewer
            ref={viewerRef}
            lineInfo={parsed.lineInfo}
            maxLineLength={parsed.maxLineLength}
            highlightedLine={highlightedLine}
            showRuler={showRuler}
            onOpenSearch={openSearch}
            onClear={clearAll}
            onToggleLine={toggleLine}
            onToggleHighlight={toggleHighlight}
          />
        )}
      </main>

      {selectedLine && (
        <ScopePopup
          popupBase={popupBase}
          popupLines={popupLines}
          maxLineLength={popupMaxLineLength}
          highlightedLine={highlightedLine}
          onClose={closePopup}
        />
      )}

      {showSearch && hasFile && parsed && (
        <SearchPopup
          lineInfo={parsed.lineInfo}
          query={searchQuery}
          mode={searchMode}
          highlightedLine={highlightedLine}
          onQueryChange={setSearchQuery}
          onSelectLine={jumpToLine}
          onClose={closeSearch}
        />
      )}

      {showHelper && <HelperPanel onClose={closeHelper} />}

      <FabGroup
        hasFile={hasFile}
        showHelper={showHelper}
        showRuler={showRuler}
        showDmlFilter={showDmlFilter}
        showOutline={showOutline}
        showCallHierarchy={showCallHierarchy}
        onToggleHelper={toggleHelper}
        onToggleRuler={toggleRuler}
        onToggleDmlFilter={toggleDmlFilter}
        onToggleOutline={toggleOutline}
        onToggleCallHierarchy={toggleCallHierarchy}
      />

      {showOutline && hasFile && parsed && (
        <OutlinePanel
          lineInfo={parsed.lineInfo}
          highlightedLine={highlightedLine}
          mainFlow={parsed.mainFlow}
          callMap={parsed.callMap}
          subroutineLineMap={parsed.subroutineLineMap}
          onJumpToLine={jumpToLine}
        />
      )}

      {showDmlFilter && hasFile && parsed && (
        <DmlPanel
          dmlLines={parsed.dmlLines}
          onJumpToLine={jumpToLine}
        />
      )}

      {showCallHierarchy && hasFile && parsed && (
        <CallHierarchyPanel
          fileName={fileName}
          subroutineIndex={parsed.subroutineIndex}
          subroutineLineMap={parsed.subroutineLineMap}
          callMap={parsed.callMap}
          searchQuery={callSearchQuery}
          onSearchQueryChange={setCallSearchQuery}
          onJumpToLine={jumpToLine}
        />
      )}
    </div>
  );
}
