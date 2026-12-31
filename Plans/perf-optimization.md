# Large-File Performance Optimization Plan

Target: **5,000–50,000 line RPGLE files (~0.5–5 MB)** with snappy interaction, zero re-render lag, smooth scrolling, and off-main-thread parsing.

> Status: **Agreed design — ready for approval before editing code.**

---

## Agreed Design Decisions

| Area | Decision |
|---|---|
| Target file size | 5,000–50,000 lines (~0.5–5 MB) |
| Primary bottleneck | Re-render lag on click/Alt/panel toggle + DOM size on large files |
| Line wrapping | Switch main view from `pre-wrap` to single-line horizontal scroll (`whiteSpace: "pre"`) for fixed row height & Ruler alignment |
| Virtualization | Add `@tanstack/react-virtual` for **`FileViewer`** and **`ScopePopup`**; optimize side panels with `React.memo` + O(1) `Map`/record lookups |
| Scroll container | Fixed-height inner scroll container (`calc(100vh - 4rem)`) with sticky header, sticky Ruler, and synchronized horizontal scroll |
| Column Ruler | Sticky bar directly below `"File Contents"` header sharing horizontal scroll (zero row-height shift) |
| Built-in Search (`Ctrl+F`) | Plain case-insensitive substring search in main `FileViewer` (floating bar, match count, `Prev`/`Next`, `Enter`/`Shift+Enter`, `Escape`, inline match highlight on visible rows only) |
| Parsing | Off-main-thread **Web Worker** reading `file.text()` and computing all derived indexes in one pass, with loading spinner and job-ID cancellation |
| `altHeld` | Replace React state with a `data-alt-held` DOM attribute toggled directly in window key listeners (0 React re-renders on `Alt`) |
| Navigation highlight | Always select/highlight (`setHighlightedLine`) when jumping from Search or side panels; keep toggle on direct row click |
| `Escape` priority | Close topmost first: `ScopePopup` → Search bar → `HelperPanel` |
| Parsing scope | Keep parsing rules unchanged **except**: ASCII fast path inside `safeSubstrRune`, CRLF stripping, and guarding `callMap` against `BEGSR` mismatch |
| Setup | Step 0 installs missing TS devDependencies (`typescript`, `typescript-eslint`, `@types/node`) and adds `tsc -b` to `build` / `typecheck` scripts |

---

## Implementation Plan

### Step 0 — Dependencies & Scripts
1. Install runtime dependency:
   - `@tanstack/react-virtual`
2. Install missing devDependencies (currently absent from `package.json`):
   - `typescript`, `typescript-eslint`, `@types/node`
3. Update `package.json` scripts:
   - `"build": "tsc -b && vite build"`
   - `"typecheck": "tsc -b --noEmit"`

*(Note: on Windows in this repo, run install commands outside the sandbox if `node_modules` ACL blocks access.)*

---

### Step 1 — Fast Parsing & Web Worker
**Files:**
- `src/utils/rpgle.ts` (update)
- `src/types/rpgle.ts` (update)
- `src/utils/parser.ts` (new — pure TS, shared by worker & tests)
- `src/workers/parseWorker.ts` (new)

**Changes:**
1. **ASCII fast path in `safeSubstrRune` (`src/utils/rpgle.ts`):**
   - Keep the exact exported signature and Go `[]rune` semantics for non-ASCII/Thai/surrogate pairs.
   - Add a fast check (`isAscii(s)` or checking code units `<= 0x7f`); when pure ASCII, slice directly without allocating `Array.from(s)`.
   - Avoid repeated `Array.from(s)` allocations inside `opIs` / `classifyOperator` by operating on the already-extracted short operator string (and reusing `isAscii` fast path).
2. **Extend shared types (`src/types/rpgle.ts`):**
   - Add `DmlLineEntry extends IndexedLineInfo { factor2: string }`.
   - Add `SubroutineLineMap = Record<string, number>`.
   - Add `ParsedFileData`:
     ```ts
     export interface ParsedFileData {
       lineInfo: LineInfo[];
       subroutineIndex: IndexedLineInfo[];
       subroutineLineMap: SubroutineLineMap;
       dmlLines: DmlLineEntry[];
       callMap: CallMap;
       mainFlow: MainFlowEntry[]; // already deduplicated by calleeName
     }
     ```
   - Add worker message types (`ParseWorkerRequest`, `ParseWorkerResponse`).
3. **Single-pass parser (`src/utils/parser.ts`):**
   - Move `randomHslColor`, `scopeBackground`, `opIs`, `classifyOperator`, `parseLines`, and `getPopupRange` out of `src/App.tsx`.
   - Normalize CRLF (`fileText.replace(/\r\n?/g, "\n")`) before splitting.
   - Compute `lineInfo`, `subroutineIndex`, `subroutineLineMap`, `dmlLines` (with precomputed `factor2`), `callMap` (defensively initialized if a `BEGSR` name is missing due to prefix vs exact quirk), and deduplicated `mainFlow` (using a `Set<string>`, eliminating O(n²) `filter`/`findIndex`) in **one pass**.
   - Keep all existing scope rules, column offsets, and Thai JSDoc comments intact.
4. **Web Worker (`src/workers/parseWorker.ts`):**
   - Listen for `{ jobId: number; file: File }`.
   - Read `const text = await file.text();` off the main thread (keeps UTF-8 decoding off UI thread).
   - Call `parseRpgle(text)` and post `{ jobId, ok: true, data }` (or `{ jobId, ok: false, error }`).
5. **Worker integration in `src/App.tsx`:**
   - Instantiate worker lazily via `new Worker(new URL("./workers/parseWorker.ts", import.meta.url), { type: "module" })`.
   - Track `activeJobIdRef` so stale responses are ignored if the user uploads another file or clears mid-parse.
   - Show a loading indicator (`isParsing` state) while the worker runs.
   - Clean up/terminate worker on unmount.
   - Validate extension and empty/error states before posting to worker.

---

### Step 2 — Virtualization & Sticky Ruler (`@tanstack/react-virtual`)
**Files:**
- `src/styles.ts` (update)
- `src/components/FileViewer.tsx` (update)
- `src/components/ScopePopup.tsx` (update)
- `src/App.tsx` (update)

**Changes:**
1. **Fixed row height & horizontal scroll (`src/styles.ts`):**
   - Export `ROW_HEIGHT = 27` (matches `0.95rem * 1.5` / `1.675rem`).
   - Switch `styles.textArea` from `whiteSpace: "pre-wrap"` / `wordBreak: "break-word"` to `whiteSpace: "pre"` / `wordBreak: "normal"` so every row has an identical height and lines align with the Ruler.
   - Style `displayContainer` as a fixed-height flex column (`height: "calc(100vh - 4rem)"`, `overflow: "hidden"`).
   - Style the virtual scroll viewport with `flex: 1`, `minHeight: 0`, `overflow: "auto"`.
2. **Virtualized `FileViewer` (`src/components/FileViewer.tsx`):**
   - Use `useVirtualizer({ count: lineInfo.length, getScrollElement: () => scrollRef.current, estimateSize: () => ROW_HEIGHT, overscan: 20 })`.
   - Render `displayHeader` (with Clear + Search button) as a fixed `flexShrink: 0` header outside the horizontal scroll track.
   - Render the **Ruler** as a sticky bar (`position: "sticky", top: 0, zIndex: 2`) inside the horizontal scroll container right under `displayHeader` when `showRuler` is enabled, so it scrolls horizontally in lockstep with code rows with zero row-height shift.
   - Keep inner content width `minWidth: "100%"` / `width: "max-content"` (or track max line width) so horizontal scroll works consistently even when long lines scroll out of view.
   - Expose imperative handle via `forwardRef` / `useImperativeHandle`:
     ```ts
     export interface FileViewerHandle {
       scrollToLine: (index: number) => void;
     }
     ```
     Implementation calls `rowVirtualizer.scrollToIndex(index, { align: "center" })`.
   - Replace every `document.querySelector('[data-line-index="..."]')` jump in side panels with `viewerRef.current?.scrollToLine(index)`.
3. **Virtualized `ScopePopup` (`src/components/ScopePopup.tsx`):**
   - Use `useVirtualizer` with `estimateSize: () => ROW_HEIGHT` and `overscan: 20` inside `popupContent` so opening a large Main scope or huge subroutine stays instant.
4. **Memoize popup computation (`src/App.tsx`):**
   - Wrap `getPopupRange` + `popupLines` slice/map in `useMemo(() => ..., [selectedLine, lineInfo])` so unrelated state updates never recompute popup data.

---

### Step 3 — Re-render Isolation (`React.memo`, Stable Callbacks, Zero-Rerender `Alt`)
**Files:**
- `src/components/LineRow.tsx` (new, extracted from `FileViewer.tsx`)
- `src/components/SubroutineBar.tsx`, `MarkerDot.tsx`, `HighlightSelected.tsx`, `LineContent.tsx` (wrap in `React.memo`)
- `src/components/OutlinePanel.tsx`, `DmlPanel.tsx`, `CallHierarchyPanel.tsx`, `FabGroup.tsx`, `ScopePopup.tsx` (wrap in `React.memo`)
- `src/App.tsx` (update)

**Changes:**
1. **Memoized `LineRow`:**
   - Extract each line row into `React.memo(LineRow)` receiving primitive props (`index`, `line`, `isHighlighted`, `searchQuery`, `onToggleLine`, `onToggleHighlight`).
   - Clicking a line re-renders **only 2 rows** (previous highlight + new highlight) instead of all N lines.
2. **Stable callbacks (`src/App.tsx`):**
   - Wrap `toggleLine`, `toggleHighlight`, `jumpToLine`, `closePopup`, `closeHelper`, and all FAB toggles in `useCallback`.
   - `jumpToLine(index)` calls `setHighlightedLine(index)` (always highlights — never toggles off) and `viewerRef.current?.scrollToLine(index)`.
   - Direct row click continues using `toggleHighlight(index)`.
3. **Zero-rerender `altHeld`:**
   - Remove `const [altHeld, setAltHeld] = useState(false)` from `App.tsx`.
   - In the window `keydown` / `keyup` / `blur` effect, toggle `viewerContainerRef.current?.setAttribute("data-alt-held", "true")` / `removeAttribute("data-alt-held")` directly on the DOM node (zero React re-renders when pressing `Alt`, and resets cleanly on `Alt+Tab` window blur).
   - Remove `altHeld` prop from `FileViewer`.
4. **O(1) side-panel lookups:**
   - `OutlinePanel`: accept pre-deduplicated `mainFlow` and `subroutineLineMap` (replace `subroutineIndex.find(...)` with `subroutineLineMap[callee]`). Also use `key={lineIndex}` instead of `key={idx}`.
   - `CallHierarchyPanel`: use `subroutineLineMap[callee]` instead of `subroutineIndex.find(...)`.
   - `DmlPanel`: read precomputed `info.factor2` instead of calling `safeSubstrRune` on every render.

---

### Step 4 — Built-in Search Bar (`Ctrl+F` / `Cmd+F`)
**Files:**
- `src/components/SearchBar.tsx` (new)
- `src/components/FileViewer.tsx` (update)
- `src/components/LineContent.tsx` (update — optional inline match highlight)
- `src/App.tsx` (update)

**Changes:**
1. **Open / Close triggers:**
   - Intercept `Ctrl+F` / `Cmd+F` (`e.preventDefault()`) only when a file is loaded (`Boolean(parsed)`), opening and focusing the search input.
   - Add a `Search` button inside `displayHeader` (next to `Clear`) for mouse discoverability.
   - `Escape` priority (topmost first):
     1. `ScopePopup` (`selectedLine !== null`)
     2. Search bar (`showSearch === true`)
     3. `HelperPanel` (`showHelper === true`)
2. **Matching & responsiveness:**
   - Plain case-insensitive substring search: uppercase the query once (`const upperQuery = deferredQuery.toUpperCase()`) using `useDeferredValue(query)` and scan `lineInfo[i].text.includes(upperQuery)`.
   - Track `matches: number[]` and `activeMatchIdx: number`.
   - Controls: match count (`{activeMatchIdx + 1} / {matches.length}` or `0 / 0`), `Prev`, `Next`, `Enter` (next), `Shift+Enter` (prev), `✕` / `Escape` (close).
   - Wrap around at ends (`(idx + 1) % matches.length`, `(idx - 1 + matches.length) % matches.length`).
   - Moving to a match calls `jumpToLine(matches[nextIdx])` (scrolls via virtualizer and highlights the row).
3. **Inline match highlighting:**
   - Pass `searchHighlight={deferredQuery}` only when `showSearch && deferredQuery.length > 0`.
   - Inside `LineContent` (only ~40–60 mounted virtual rows!), split and wrap matching substrings in `<mark>` tags.

---

### Step 5 — Verification Checklist
1. **Static checks:**
   - `npm run typecheck` — 0 errors
   - `npm run lint` — 0 errors / 0 warnings
   - `npm run build` — clean production bundle including worker chunk
2. **Runtime & profiling checks (test with `testing/LNPOST01.rpgle` + a generated 50,000-line RPGLE file):**
   - Upload responsiveness: UI shows spinner and stays interactive while worker reads/parses.
   - Rapid re-upload / `Clear` mid-parse: stale worker response is ignored cleanly.
   - DOM size: only ~40–80 `.line-row` nodes mounted for a 50,000-line file.
   - Highlight click latency: React DevTools Profiler shows only 2 `LineRow` commits (old + new).
   - Pressing `Alt` (and `Alt+Tab` blur): 0 React re-renders; `data-alt-held` toggles and clears properly.
   - Horizontal scrolling: long lines do not wrap; sticky Ruler aligns accurately across all columns.
   - Side-panel navigation (`OutlinePanel`, `DmlPanel`, `CallHierarchyPanel`): clicking off-screen items scrolls smoothly to center and keeps the target highlighted even on repeat clicks.
   - `Ctrl+F` search: finds off-screen matches, wraps Prev/Next, highlights inline matches on visible rows, and respects `Escape` priority order.
   - `ScopePopup`: opens large Main/subroutine blocks smoothly with virtual scrolling.
   - Existing RPGLE behavior check: `DBGxxx`, scope shading, `BEGSR`/`ENDSR` bars, Thai `POPUP_KEYS` (`พ`/`ฑ`), and `Delete` clear shortcut all work identically.

---

## Non-goals (Deferred to Separate Fix Pass)
- Changing `classifyOperator` (`FORCE` vs `FOR`, negative scope guard, column-6 spec check, DML/`EXSR` exact anchoring) — tracked in [bug-report.md](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/Plans/bug-report.md).
- Main Flow active-path semantics (`ENDSR`, inter-subroutine comments, diamond graph highlighting) — tracked in [bug-report.md](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/Plans/bug-report.md) & [todo.txt](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/Plans/todo.txt).
- `App.css` `.markerDot:hover` / `.line-row:hover` overrides and responsive side-panel drawer layout — tracked in [bug-report.md](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/Plans/bug-report.md).
