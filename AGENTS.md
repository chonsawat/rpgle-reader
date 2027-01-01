# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Stack

- React 19 (`^19.3.1`) + Vite 8 (`^8.3.4`), TypeScript (`^6.0.3`, `.ts`/`.tsx` with `strict: true`), `"type": "module"` in `package.json`.
  - Virtual scrolling via `@tanstack/react-virtual` (`^3.15.7`).
  - Keyboard shortcuts via `@tanstack/react-hotkeys` (`^1.1.0`) (`useHotkey`, `useKeyHold`).
  - TypeScript config uses project references: `tsconfig.json` → `tsconfig.app.json` (`src`, `target: ES2022`, `jsx: react-jsx`, `strict: true`, `noEmit: true`) and `tsconfig.node.json` (`vite.config.ts`, `target: ES2023`, `types: ["node"]`, `strict: true`).
  - `src/vite-env.d.ts` provides `/// <reference types="vite/client" />`.
  - Both `package-lock.json` and `pnpm-lock.yaml` (plus `pnpm-workspace.yaml`) exist at the repo root.
- PWA support via `vite-plugin-pwa` (`^2.0.0`) configured in `vite.config.ts`:
  - `registerType: 'autoUpdate'`, `includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png']` (note: `public/favicon.svg`, `public/icons.svg`, and `public/icons/icon-512.png` exist on disk; `public/icons/icon-192.png` does not).
  - Workbox `globPatterns: ['**/*.{js,css,html,png,svg}']`
  - Manifest: `name: 'RPGLE Reader'`, `short_name: 'RPGLEReader'`, `description: 'An RPGLE source code reader'`, `display: 'standalone'`, `start_url: '/'`, `theme_color: '#20305a'`, `background_color: '#ffffff'`, icon `/icons/icon-512.png`
  - `devOptions: { enabled: true }`
  - `vite.config.ts` also sets `process.env.BROWSER = 'brave'`.
- ESLint 10 (`eslint.config.js`): ignores `dist/` and `dev-dist/`, checks `**/*.{ts,tsx}` with `js.configs.recommended`, `tseslint.configs.recommended`, `reactHooks.configs.flat.recommended`, `reactRefresh.configs.vite`, `globals.browser`, and `ecmaFeatures: { jsx: true }`. Adds `globals.node` specifically for `vite.config.ts`.

## Commands

```
npm run dev        # dev server
npm run build      # typecheck + production build → dist/ (tsc -b && vite build)
npm run typecheck  # TypeScript check without emit (tsc -b --noEmit)
npm run lint       # eslint . (TS/TSX)
npm run preview    # preview production build
```

No test framework is configured.

## Architecture

- `index.html` — loads `/src/main.tsx` (`<title>text-reader</title>`).
- `src/main.tsx` — mounts `<App />` inside `<StrictMode>` (using `document.getElementById('root')!`) and imports `src/index.css`.
- `src/index.css` — defines `@keyframes rpgle-spin` for the parsing spinner.
- `src/App.tsx` — root component owning UI state, Web Worker lifecycle, popup memo, global hotkeys/scroll lock, and composition of UI components:
  - Local types: `PopupData`, `AltHeldSyncProps`
  - Local component: `AltHeldSync` (uses `useKeyHold("Alt")` and calls `viewerRef.current?.setAltHeldAttr(...)` in an effect)
  - State: `parsed` (`ParsedFileData | null`), `fileName`, `error`, `isParsing`, `selectedLine`, `highlightedLine`, `showOutline`, `showDmlFilter`, `showRuler`, `showCallHierarchy`, `showHelper`, `showSearch`, `searchQuery`, `callSearchQuery`, `searchMode`
  - Refs: `viewerRef` (`FileViewerHandle`), `workerRef` (`Worker | null`), `activeJobIdRef` (guards against stale worker responses)
  - Handlers (memoized via `useCallback`): `ensureWorker`, `clearAll`, `toggleLine`, `toggleHighlight`, `jumpToLine`, `closePopup`, `closeHelper`, `openSearch`, `closeSearch`, `toggleHelper`, `toggleRuler`, `toggleDmlFilter`, `toggleOutline`, `toggleCallHierarchy`, `handleFileUpload`
  - Global hotkeys via `useHotkey`: `Mod+F` (open search, `enabled: hasFile`), `{ default: "H", alternates: ["Shift+H"] }` (toggle helper panel), `Escape` (close popup/search/helper in priority order), `Delete` (clear file, `enabled: hasFile`, `ignoreInputs: true`)
- `src/utils/parser.ts` — single-pass RPGLE parser and popup block range resolver:
  - Exports: `PopupRange`, `parseRpgle(fileText: string): ParsedFileData`, `getPopupRange(lineInfo, clickedIndex)`
  - Local types/constants: `OperatorKind`, `DML_REGEX`, `EXSR_REGEX`
  - Local helpers: `randomHslColor`, `scopeBackground`, `isDarkColor`, `opIs`, `classifyOperator`
- `src/workers/parseWorker.ts` — module Web Worker that receives `ParseWorkerRequest` (`{ jobId, file }`), reads `await file.text()`, runs `parseRpgle(text)`, and posts `ParseWorkerResponse`.
- `src/types/rpgle.ts` — shared TypeScript interfaces and types: `LineInfo`, `IndexedLineInfo`, `DmlLineEntry`, `PopupLine`, `CallMap`, `SubroutineLineMap`, `MainFlowEntry`, `SelectedLine`, `SearchMode`, `SearchSnippet`, `ParsedFileData`, `ParseWorkerRequest`, `ParseWorkerResponse`.
- `src/styles.ts` — exports `MARKER_COLOR` (`"#db2373"`), `ROW_HEIGHT` (`27`), and the shared inline `styles` object typed with `satisfies Record<string, CSSProperties>` (no CSS modules/Tailwind).
- `src/utils/rpgle.ts` — ES module exporting `safeSubstrRune(s: string, start: number, length: number): string` (with an internal ASCII fast path).
- `src/App.css` — className/attribute rules only: `[tabindex="0"]:focus`, `.line-row:hover`, `.popupRow:hover`, `.markerDot:hover`, `.uploadButton:hover`, `.uploadButton:active`. (No CSS rule exists for `.subroutineMarker` or `[data-alt-held="true"]`.)
- `src/components/` — modular React components:
  - Row sub-components: `LineRow.tsx`, `SubroutineBar.tsx`, `MarkerDot.tsx`, `HighlightSelected.tsx`, `LineContent.tsx`
  - Upload & main viewer: `FileUpload.tsx`, `FileViewer.tsx`
  - Modals & controls: `ScopePopup.tsx`, `SearchPopup.tsx`, `HelperPanel.tsx`, `FabGroup.tsx`
  - Side panels: `OutlinePanel.tsx`, `DmlPanel.tsx`, `CallHierarchyPanel.tsx`
- `testing/` — sample RPGLE fixtures: `LNPOST01.rpgle`, `LNPOST01_BUG.rpgle`.
- `Plans/` — planning and audit notes (`bug-report.md`, `perf-optimization.md`, `todo.txt`).

## Non-obvious patterns

- **Always use `safeSubstrRune(s, start, length)` from `src/utils/rpgle.ts`** for column-based RPGLE parsing — it uses a fast ASCII `slice` path when all code units are `<= 0x7f` and falls back to `Array.from(s)` (Go `[]rune` semantics) for non-ASCII strings. Never call `s.slice()` or `s.substring()` directly for RPGLE column slicing.
- Fixed-column offsets passed to `safeSubstrRune` (0-based start, length):
  - Comment flag: `safeSubstrRune(text, 6, 1) === "*"` (column 7, 1-based)
  - Subroutine name on `BEGSR`: `safeSubstrRune(text, 11, 10).trim()` (columns 12–21, 1-based)
  - RPGLE operator: `safeSubstrRune(text, 25, 10).trim()` (columns 26–35, 1-based)
  - Factor2 (DML target / `EXSR` callee): `safeSubstrRune(text, 35, 10).trim()` (columns 36–45, 1-based)
- **Hotkeys:** all keyboard shortcuts use `@tanstack/react-hotkeys` hooks instead of manual `keydown`/`keyup` listeners:
  - `App` uses `useHotkey("Mod+F", ...)`, `useHotkey({ default: "H", alternates: ["Shift+H"] }, ...)`, `useHotkey("Escape", ...)`, and `useHotkey("Delete", ...)` (with `ignoreInputs: true` for Delete).
  - `LineRow` registers a per-row `useHotkey` targeted at the row element ref with `POPUP_HOTKEY` (`default: "R"`, alternates `["Shift+R"]`), calling `onToggleLine(index)`.
  - `ScopePopup` registers `useHotkey` for `SCROLL_HOTKEY` (`default: "S"`, alternates `["Shift+S"]`) to scroll to `highlightedLine`; `preventDefault` is disabled on the registration and called manually only when the target line is found.
  - `SearchPopup` registers `useHotkey("Escape", onClose, { target: popupRef })` on its dialog element. Targeting the dialog keeps the Escape hotkey from being skipped by the library's ARIA dialog layer handling while focus is inside the popup.
  - `Alt` held state is tracked via `useKeyHold("Alt")` inside `AltHeldSync` (key-state tracker resets on window blur/visibility change); the effect writes the attribute through `FileViewerHandle.setAltHeldAttr` without re-rendering `App`.
- **Virtualization:** `FileViewer`, `ScopePopup`, and `SearchPopup` use `@tanstack/react-virtual` (`useVirtualizer`, `overscan: 20`) with the shared `ROW_HEIGHT` (`27` px) constant from `src/styles.ts`. `SearchPopup` also uses variable row heights (`HEADER_ROW_HEIGHT = 26`, `DIVIDER_ROW_HEIGHT = 17`) and `useDeferredValue(query)`.
- **Imperative viewer handle:** `FileViewer` is wrapped in `forwardRef` and exposes `FileViewerHandle` (`scrollToLine`, `setAltHeldAttr`). `Alt` key state (from `useKeyHold("Alt")`) is synced via `AltHeldSync` and written directly as a `data-alt-held="true"` attribute on the container DOM node to avoid re-rendering `App` on every Alt press.
- **Worker job cancellation:** `App` increments `activeJobIdRef.current` on each new upload and on `clearAll()`. Worker responses whose `jobId` does not match `activeJobIdRef.current` are discarded.
- `styles.outlineItem` specifies individual `borderTop`/`borderRight`/`borderBottom`/`borderLeft: "none"` (instead of `border: "none"`) so active items overriding `borderLeft` don't mix shorthand and longhand CSS properties in React.
- Clear button uses `onClick` (single click) to call `clearAll()`; pressing `Delete` while a file is loaded also calls `clearAll()`.
- Side panels (`OutlinePanel`, `DmlPanel`, `CallHierarchyPanel`) use a flex column container with `overflow: "hidden"`, sticky `flexShrink: 0` header(s), and a scrollable `overflowY: "auto", flex: 1, minHeight: 0` body.
- Side panels and `SearchPopup` navigate via `jumpToLine(index)` (which sets `highlightedLine` to `index` and calls `viewerRef.current?.scrollToLine(index)`). Only clicking a row directly in `FileViewer` calls `toggleHighlight(index)`.

## Code style

- Strict TypeScript (no `any`), using `import type` for type-only imports and explicit component `*Props` interfaces.
- Uses `const` and `let` (no `var` in `src/`).
- All shared inline styles live in `src/styles.ts` (`satisfies Record<string, CSSProperties>`).
- JSDoc comments in Thai (project convention — do not translate them).

## Business Rules

### Homepage
- Rendered when no file is loaded and not parsing (`!hasFile && !isParsing`).
- Hero `<header>` uses the dark navy-to-blue gradient (`styles.header`) with the badge `"RPGLE · Fixed-Format Source Reader"`, heading `"RPGLE Traditional Form Viewer"` (`styles.title`), and subtitle about exploring scopes/subroutines/call flow locally in the browser (`styles.subtitle`).
- `FileUpload` renders the upload card with an icon, `"Choose File"` button, and supported extensions hint (`.rpgle`, `.sqlrpgle`, `.txt`, `.md`, `.json`, `.csv`, `.log`). `.uploadButton` has hover/active feedback via `src/App.css`.

### File upload and `clearAll()`
- Accepted extensions: `.txt`, `.md`, `.json`, `.csv`, `.log`, `.rpgle`, `.sqlrpgle` (case-insensitive regex `/(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i`).
- `handleFileUpload` reads `e.target.files?.[0]` and calls `clearAll()` immediately before checking `file` — cancelling the file picker also resets all state.
- Disallowed extensions are rejected without loading content, showing: `"Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle, .sqlrpgle)"`.
- Valid files are sent to the `parseWorker.ts` Web Worker (`{ jobId, file }`), setting `isParsing = true` and showing a spinner box (`"Parsing {fileName}..."`).
- File read / worker failures reset `parsed` to `null` and show: `"Error reading file. Please try again."`.
- `clearAll()` (memoized via `useCallback`) increments `activeJobIdRef.current` and resets:
  - `parsed` → `null`, `fileName` → `""`, `error` → `""`, `isParsing` → `false`
  - `selectedLine` → `null`, `highlightedLine` → `null`
  - `showOutline` → `true`, `showDmlFilter` → `true`, `showRuler` → `false`, `showCallHierarchy` → `true`, `showHelper` → `false`, `showSearch` → `false`, `searchQuery` → `""`, `callSearchQuery` → `""`

### Line parsing (`parseRpgle` in `src/utils/parser.ts`)
Input text has CRLF/CR line endings normalized (`/\r\n?/g` → `"\n"`) before splitting on `"\n"`. Each line is uppercased and processed in a single pass with running `scope` (starts at `0`) and subroutine tracking state, returning `ParsedFileData`: `lineInfo`, `subroutineIndex`, `subroutineLineMap`, `dmlLines`, `callMap`, `mainFlow`, and `maxLineLength`.

Every line produces a `LineInfo`:

| Field | Description |
|---|---|
| `text` | Uppercased raw line text (`lines[i].toUpperCase()`) |
| `colorScope` | Scope level used for `backgroundColor` and the `DBGxxx` label |
| `backgroundColor` | RGBA color string from `scopeBackground(colorScope)` (`""` at scope 0) |
| `marker` | `true` for scope-opening (`IF`/`DO`/`FOR`/`MONITOR`/`SELECT`), scope-closing (`END*` except `ENDSR` and `ENDCS`), and `ELSE`/`WHEN`/`OTHER` |
| `isOpenMarker` | `true` for scope-opening keywords (`IF`, `DO`, `FOR`, `MONITOR`, `SELECT`) |
| `isCloseMarker` | `true` for `END*` keywords excluding `ENDSR` and `ENDCS` |
| `subRoutineName` | Name of the currently open subroutine, or `""` |
| `subRoutineColor` | Random HSL color assigned to the subroutine bar; retained on the `ENDSR` line itself |
| `operator` | Trimmed operator from columns 26–35 (or `""` for comment/short lines) |

- **Length guard:** `text.length > 25`.
- **Comment skip:** if `safeSubstrRune(text, 6, 1) === "*"`, operator extraction, scope changes, and subroutine tracking are skipped.
- **Operator extraction:** `safeSubstrRune(text, 25, 10).trim()`.
- **Single-pass indexing** (when `operator !== ""`):
  - `operator === "BEGSR"`: pushes `{ ...info, lineIndex: i }` to `subroutineIndex`, initializes `callMap[subRoutineName] = []` if absent, and records the first `lineIndex` in `subroutineLineMap[subRoutineName]`.
  - `DML_REGEX` (`/^(WRITE|UPDATE|DELETE)/`): extracts `factor2 = safeSubstrRune(text, 35, 10).trim()` and pushes `{ ...info, lineIndex: i, factor2 }` to `dmlLines`.
  - `EXSR_REGEX` (`/^EXSR/`): extracts `target = safeSubstrRune(text, 35, 10).trim()`. Inside a subroutine, appends unique non-empty `target` to `callMap[subRoutineName]`. Outside subroutines (Main scope), deduplicates by `seenMainCallees` and pushes `{ lineIndex: i, calleeName: target, children: [] }` to `mainFlow`.
  - After the main loop, each `mainFlow` entry's `children` is populated from `callMap[entry.calleeName] ?? []`.

### Scope rules (`classifyOperator` + `parseRpgle`)
Keywords are matched by prefix using `opIs(operator, ...keywords)`:

| Operator prefix | `scope` change | `colorScope` | `marker` | `isOpenMarker` | `isCloseMarker` |
|---|---|---|---|---|---|
| `IF`, `DO`, `FOR`, `MONITOR`, `SELECT` | `scope += 1` *before* capturing `colorScope` | `scope` after increment | `true` | `true` | `false` |
| `END` (excluding `ENDSR`, `ENDCS`) | `scope -= 1` *after* capturing `colorScope` | `scope` before decrement | `true` | `false` | `true` |
| `ELSE`, `WHEN`, `OTHER` | none | current `scope` | `true` | `false` | `false` |
| All other non-comment lines | none | current `scope` | `false` | `false` | `false` |

### Background color formula (`scopeBackground`)
```ts
if (colorScope === 0) return "";
const grey = 255 - ((colorScope % 17) + 1) * 15;
const blue = 250 - Math.floor(colorScope / 17) * 50;
return `rgba(${grey}, ${grey}, ${blue}, 1)`;
```

- `isDarkColor(grey, blue)` is exported from `src/utils/parser.ts`, computes perceived brightness `(grey * 886 + blue * 114) / 1000`, and returns `true` when `< 170`. `LineContent` and `SearchPopup` use it (parsing the RGB values from `backgroundColor`) to switch text color to `#ffffffc9` on dark scope backgrounds.

### Subroutine tracking
- **BEGSR:** `parseRpgle` matches via prefix `opIs(operator, "BEGSR")`, sets `subRoutineName` to `safeSubstrRune(text, 11, 10).trim()` (columns 12–21), and assigns a random color via `randomHslColor()` (`hsl(${h}, 70%, 45%)`).
  - *Quirk:* tracking uses prefix matching (`opIs(operator, "BEGSR")`), whereas indexing filters by exact match (`operator === "BEGSR"`). If a `BEGSR` operator ever had trailing characters, it would be tracked for row coloring but omitted from `subroutineIndex`, `subroutineLineMap`, and `callMap` initialization.
- **ENDSR:** `parseRpgle` matches via prefix `opIs(operator, "ENDSR")`, saves `subRoutineColor` into `subRoutineEndColor`, then clears both `subRoutineName` and `subRoutineColor`.
- Each line's stored `subRoutineColor` is `subRoutineColor || subRoutineEndColor`; `subRoutineEndColor` is immediately reset to `""` so only the `ENDSR` line retains the bar color after `subRoutineName` is cleared.

### Row visual elements (`LineRow` + sub-components)
- **`LineRow` (memoized):** absolutely positioned virtual row (`height: ROW_HEIGHT` / `27px`, `transform: translateY(${start}px)`) with `data-line-index={index}`, `tabIndex={0}`, and hover `title` (`Line ${index + 1}`).
- **`SubroutineBar` (left):** 5px-wide × `ROW_HEIGHT`-tall (`27px`) vertical bar (`borderRadius: "0px"`) in the subroutine's HSL color; transparent placeholder (`borderRadius: "50%"`) outside subroutines.
- **`MarkerDot` (left of DBG label):** 10px × 10px circular dot (`borderRadius: "50%"`) in `MARKER_COLOR` (`"#db2373"`) when `visible` is true; transparent otherwise. In the main list, clicking a visible dot (`marker === true`) calls `e.stopPropagation()` and `onToggleLine(index)`. Note: `.markerDot:hover` in `src/App.css` applies `cursor: pointer; background-color: #ffcde3 !important` on hover even for non-marker placeholders.
- **`LineContent`:** renders `DBG` + 3-digit zero-padded `colorScope` (e.g. `DBG001`) in a `<pre>` and the line `text` in a second `<pre>`, both bold when `marker === true` and shaded with `backgroundColor`. Accepts an optional `pre` style override (used by `ScopePopup` with `styles.popupPre`; defaults to `styles.textArea`). When `backgroundColor` is set, both `<pre>`s also get `outline: 0.01rem solid ${backgroundColor}` and `mixBlendMode: "multiply"`; if `isDarkColor` reports the background is dark, both `<pre>`s get `color: "#ffffffc9"`. The DBG badge uses `padding: 6px 6px 4px 4px`, while the text `<pre>` uses `flex: 1`, `marginLeft: "1rem"`, `marginRight: "0.5rem"`, and no vertical padding.
- **`HighlightSelected` (right):** 5px-wide × `ROW_HEIGHT`-tall (`27px`) vertical bar (`marginLeft: "auto"`, `marginRight: "0.25rem"`) in `MARKER_COLOR` when `visible` is true (transparent placeholder otherwise). Rendered in main list, `ScopePopup`, and `SearchPopup` rows.

### Line highlight and Alt cursor
- **Plain left-click** (`e.button === 0` with no Ctrl/Shift/Alt/Meta modifier) calls `onToggleHighlight(index)`: sets `highlightedLine = index`, or clears it to `null` if the same line is clicked again. Only one line can be highlighted at a time, and highlighting is independent of the scope-block popup.
- Row hover tooltip (`title`) in `LineRow` displays `Line {index + 1}` (1-based).
- Holding/releasing `Alt` (or window `blur`/visibility change) updates `useKeyHold("Alt")`; `AltHeldSync` calls `viewerRef.current?.setAltHeldAttr(...)` to toggle `data-alt-held="true"` on the `FileViewer` container DOM element without re-rendering `App`.
- `.line-row:hover { cursor: pointer; }` in `src/App.css` sets the hover cursor for line rows.

### Scope-block popup (`selectedLine` and `getPopupRange`)
- **Open / toggle triggers** (all call `toggleLine(index)`, toggling `selectedLine` between `{ index }` and `null`):
  - **Alt+Click** on any line row
  - Pressing `r` / `R` (`POPUP_HOTKEY` via `useHotkey` in `LineRow.tsx`, including Shift variants) while a line row is focused (`tabIndex={0}`)
  - Clicking a **marker dot** (only when `marker === true`; calls `e.stopPropagation()` so it does not trigger highlight)
- **Close triggers:** toggling the same line again, pressing **Escape** (priority: `ScopePopup` → `SearchPopup` → `HelperPanel`), clicking the overlay, or clicking the `✕` button.
- Background scroll is locked (`document.body.style.overflow = "hidden"`) while `selectedLine || showSearch || showHelper` is active.
- **Block selection (`getPopupRange` in `src/utils/parser.ts`) — three cases:**
  - **Case A (`colorScope > 0`):** `base = Math.max(0, clicked.colorScope)`. Walks backward to the nearest line with `colorScope === base && isOpenMarker` (unless the clicked line itself has `isOpenMarker`); walks forward to the nearest line with `colorScope === base && isCloseMarker` (unless the clicked line itself has `isCloseMarker`). Stops early if any line's `colorScope < base`.
  - **Case B (`colorScope === 0`, inside a named subroutine or on the `ENDSR` line):** bound to the `BEGSR`…`ENDSR` block of that subroutine. `ENDSR` detection: `clicked.subRoutineName === "" && clicked.subRoutineColor !== "" && clickedIndex > 0 && lineInfo[clickedIndex - 1].subRoutineName !== ""`.
  - **Case C (`colorScope === 0`, Main scope):** walks outward while adjacent lines are not inside any subroutine (`subRoutineName === "" && subRoutineColor === ""`). Includes higher-DBG lines nested within Main scope.
- **Popup display (`ScopePopup`):**
  - Virtualized with `@tanstack/react-virtual` (`estimateSize: () => ROW_HEIGHT`, `overscan: 20`).
  - Header: `DBG{pad3(popupBase)} or higher · {N} line(s) | {popupSubRoutine || "Main"}`.
  - Marker dots inside the popup are shown in `MARKER_COLOR` only when `line.colorScope === clicked.colorScope`; other marker dots are transparent.
  - Popup rows also render `<HighlightSelected visible={highlightedLine === line.index} />`.
  - Pressing `s` / `S` while the popup is open (registered via `useHotkey` `SCROLL_HOTKEY`) scrolls the popup to the line matching `highlightedLine` (`rowVirtualizer.scrollToIndex(..., { align: "center" })`); ignored when `highlightedLine` is `null`, not present in the popup, or Ctrl/Cmd/Alt is held. `preventDefault()` is called only when the target line is found.

### Clear button and Delete shortcut
Single click (`onClick`) on the Clear button in `FileViewer`'s header, or pressing `Delete` while `hasFile` is true (registered via `useHotkey` with `ignoreInputs: true`, so text inputs, textareas, selects, contentEditable, and focused controls keep their own handling), invokes `clearAll()` (see [File upload and `clearAll()`](#file-upload-and-clearall)).

### FAB group (`FabGroup`)
Fixed at bottom-left (`bottom: "1.5rem"`, `left: "1.5rem"`). **Help** is always visible; the remaining buttons render only when `hasFile` is true. Active buttons apply `styles.fabButtonActive`.

| Button | State toggled | Default |
|---|---|---|
| Help | `showHelper` | `false` |
| Ruler | `showRuler` | `false` |
| DML | `showDmlFilter` | `true` |
| Outline | `showOutline` | `true` |
| Calls | `showCallHierarchy` | `true` |

### Search popup (`SearchPopup`)
- Controlled by `showSearch`, `searchQuery`, and `mode: SearchMode` (`"all"`, extensible for future filter modes). Uses `useDeferredValue(query)` for responsive typing on large files.
- **Open triggers:** `Search` button in `FileViewer`'s header (`headerActions`, next to `Clear`), or `Mod+F` via `useHotkey` (Ctrl+F on Windows/Linux, Cmd+F on macOS; enabled only when `hasFile` is true, which also controls `preventDefault`).
- **Close triggers:** pressing **Escape** (handled by `useHotkey("Escape", onClose, { target: popupRef })` inside `SearchPopup`; App's global Escape still preserves `ScopePopup` → `SearchPopup` → `HelperPanel` priority), clicking the overlay, or clicking `✕`. Preserves the last `searchQuery` across open/close; resets on `clearAll()`. Search input also has an inline `✕` clear button when `query` is non-empty.
- Background scroll is locked (`document.body.style.overflow = "hidden"`) while `selectedLine || showSearch || showHelper` is active.
- **Matching & context:** case-insensitive substring search against `lineInfo[i].text`. Each match includes `-2` to `+2` surrounding lines (clamped to file bounds); overlapping or adjacent ranges (`start <= prev.end + 1`) merge into a single contiguous `SearchSnippet`.
- **Popup header:** shows `Search`, plus `· {totalMatches} match(es) in {snippets.length} snippet(s)` when query is non-empty.
- **Virtualized rows (`SearchRowItem`):** flattens snippets into `divider` (`17px`), `header` (`26px`), and `line` (`ROW_HEIGHT` / `27px`) items rendered with `useVirtualizer` (`overscan: 20`).
- **Snippet header:** displays the subroutine name resolved by `getSubroutineLabel(lineInfo, index)` (`"Main"` outside subroutines; handles `ENDSR` via `lineInfo[index - 1].subRoutineName`). Merged snippets spanning multiple subroutines join unique labels with `" / "`.
- **Row display:** `#0001` 1-based line number, `SubroutineBar`, `MarkerDot`, `DBGxxx` badge, and line text with matched substrings wrapped in `<mark>` and matching rows tinted (`styles.searchMatchRow` ≈ `rgba(255, 235, 59, 0.1)` plus a `2px solid` outline in the same color with `mixBlendMode: "multiply"`). Local helper `getTextColor(backgroundColor)` parses RGB values and calls `isDarkColor`; the DBG badge and non-match context lines get `#ffffffc9` text when their `info.backgroundColor` is dark, while match text stays dark against the light highlight. Merged snippets are separated by a divider.
- **Snippet header style:** `styles.searchSnippetHeader` uses flex alignment, `gap: "0.5rem"`, light grey background (`#f6f8fa`), `borderRadius: "4px"`, a `3px solid MARKER_COLOR` left border, `0.8rem` font size, weight `600`, and color `#24292f` (restored from commit `d665db8`).
- **Click behavior:** calls `onSelectLine(i)` (`jumpToLine`, which sets `highlightedLine` to `i` and scrolls via virtualizer with `align: "center"`) and closes the popup.
- **Empty states:** `"Type a name or keyword to search"` and `"No matches found for \"...\""`.

### Ruler
- Controlled by `showRuler` state; inserted as an extra virtual row directly inside `FileViewer`'s `useVirtualizer` at `rulerVirtualIndex = highlightedLine` (above the highlighted line), shifting subsequent line indices by `+1`.
- `FileViewerHandle.scrollToLine(index)` adjusts `targetIndex = showRuler ? index + 1 : index` before calling `rowVirtualizer.scrollToIndex(targetIndex, { align: "center" })`.
- Mirrors normal row layout (5px spacer, 10px spacer with `marginLeft: "1rem"`, hidden `DBG000` ghost `<pre>` for alignment).
- Displays the RPGLE fixed-format column header: `"     CL0N01Factor1+++++++Opcode(E)+Factor2+++++++Result++++++++Len++D+HiLoEq....Comments"`.
- Text color: `#3b5bdb`; background: `#f0f4ff`; bottom border: `1px solid #c8d8ff`.

### Outline / Main Flow panel (`OutlinePanel`)
- Controlled by `showOutline` state; fixed top-right (`top: "2.5rem"`, `right: "1.5rem"`) when a file is loaded, with a sticky header and scrollable body.
- Header: `"Main Flow"`.
- Backed by `mainFlow` (Main-scope `EXSR` calls already deduplicated in `parseRpgle` to keep the first occurrence per `calleeName`), `callMap`, and `subroutineLineMap`.
- Empty states:
  - When `highlightedLine === null`: `"Click a line to trace flow naja"`
  - When `mainFlow.length === 0`: `"No EXSR calls in Main scope"`
- Renders a recursive, cycle-safe call tree using local helpers:
  - `srIsDescendant(target, rootSr, visited)` — checks whether `target` is reachable from `rootSr` in `callMap`.
  - `renderCallTree(srName, depth, activePath, visited)` — recursively renders child callees prefixed with `↳ `, indented by `depth * 1.5rem`, cloning `visited` per branch.
  - `buildActivePath(rootSr)` — DFS returning the path from top-level `rootSr` down to `activeSr`.
- Active path highlighting (bold `MARKER_COLOR` with `borderLeft: "3px solid #db2373"`):
  - When `highlightedLine` is inside a subroutine (`subRoutineName !== ""`), `activeSr` is that subroutine; matching top-level entries (direct or descendant) and their DFS path to `activeSr` are highlighted.
  - When `highlightedLine` is in Main scope, the nearest preceding `mainFlow` entry (`entry.lineIndex <= highlightedLine`) determines `activeMainCallee`, and the entry matching `activeMainCallee` is highlighted.
- Click behavior:
  - Top-level nodes call `onJumpToLine(lineIndex)` (the `EXSR` call site in Main scope).
  - Child `↳ callee` nodes look up `subroutineLineMap[callee]`; if found, they call `onJumpToLine(calleeLineIndex)`.

### DML panel (`DmlPanel`)
- Controlled by `showDmlFilter` state; fixed bottom-right (`bottom: "2rem"`, `right: "1.5rem"`) when a file is loaded, with a sticky header and scrollable body.
- Header: `"DML Operations"`.
- Backed by `dmlLines: DmlLineEntry[]` computed in `parseRpgle` (lines whose `operator` matches `/^(WRITE|UPDATE|DELETE)/`, with `factor2` pre-extracted from columns 36–45).
- Each item shows the 1-based line number (`#0001` format), `operator`, and `factor2` (shown when non-empty).
- Clicking an item calls `onJumpToLine(info.lineIndex)`.
- Empty state: `"No WRITE / UPDATE / DELETE found"`.

### Call Hierarchy panel (`CallHierarchyPanel`)
- Controlled by `showCallHierarchy` and `callSearchQuery` state; fixed top-left (`top: "2.5rem"`, `left: "1.5rem"`) when a file is loaded, with sticky headers, a search bar, and a scrollable body.
- Header: `"Call Hierarchy (Subroutine)"`, followed by a second dark sub-header displaying `fileName` (`backgroundColor: "#111"`, `color: "#cccccc"`), and a search input (`placeholder="Search subroutine..."`, with an inline `✕` clear button when non-empty).
- Backed by `subroutineIndex`, `subroutineLineMap`, and `callMap` computed in `parseRpgle`:
  - `callMap` is initialized with every `subRoutineName` (where `operator === "BEGSR"`) mapped to `[]`.
  - For every line inside a named subroutine (`info.subRoutineName`) whose `operator` matches `/^EXSR/`, the callee is extracted from columns 36–45 and appended if non-empty and not already present.
- Filtering (`useMemo`, case-insensitive trimmed substring match on `searchQuery`):
  - If the parent subroutine name matches, it is shown with **all** of its callees.
  - Otherwise, if one or more of its callees match, the parent is shown with **only** the matching callees.
- Renders each subroutine as a parent button (calls `onJumpToLine(info.lineIndex)`) and its callees as indented child buttons prefixed with `↳ ` (calls `onJumpToLine(subroutineLineMap[callee])` if found).
- Empty states: `"No subroutines found"` and `"No matching subroutines"`.

### Helper panel (`HelperPanel`)
- Controlled by `showHelper` state; modal overlay (`helperOverlay`).
- Header: `"Keyboard Shortcuts"`.
- Opened/closed by pressing **H** / **Shift+H** (global `useHotkey` in `App`, works regardless of whether a file is loaded), clicking the Help FAB, clicking the overlay, clicking the `✕` button, or pressing **Escape** (lowest priority after `ScopePopup` and `SearchPopup`).
- Displays a table of keyboard shortcuts:

| Key | Action |
|---|---|
| Ctrl / Cmd + F | Open search popup |
| Alt + Click | Open scope-block popup |
| r / R | Open popup on focused line |
| s / S | Scroll popup to highlighted line |
| h / H | Toggle helper panel |
| Delete | Clear loaded file |
| Click marker dot | Open popup on that line |
| Escape | Close popup / search / helper |
| Click overlay | Close popup / search / helper |
| Click ✕ | Close popup / search / helper |
| Click line | Highlight line |
| Click same line | Remove highlight |

## BOB Plans

Store all BOB plans in the `Plans/` folder instead of the project root.
