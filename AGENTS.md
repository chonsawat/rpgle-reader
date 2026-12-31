# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Stack

- React 19 (`^19.3.1`) + Vite 8 (`^8.3.4`), TypeScript (`.ts`/`.tsx` with `strict: true`), `"type": "module"` in `package.json`.
  - TypeScript config uses project references: `tsconfig.json` → `tsconfig.app.json` (`src`, `target: ES2022`, `jsx: react-jsx`, `strict: true`, `noEmit: true`) and `tsconfig.node.json` (`vite.config.ts`, `target: ES2023`, `types: ["node"]`, `strict: true`).
  - `src/vite-env.d.ts` provides `/// <reference types="vite/client" />`.
  - Note: `package.json` currently lists `@types/react` and `@types/react-dom` only — `typescript`, `typescript-eslint`, and `@types/node` are not yet declared in `devDependencies` (though `eslint.config.js` imports `typescript-eslint`). Both `package-lock.json` and `pnpm-lock.yaml` exist at the repo root.
- PWA support via `vite-plugin-pwa` (`^2.0.0`) configured in `vite.config.ts`:
  - `registerType: 'autoUpdate'`, `includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png']` (note: only `public/icons/icon-512.png` currently exists on disk).
  - Workbox `globPatterns: ['**/*.{js,css,html,png,svg}']`
  - Manifest: `name: 'RPGLE Reader'`, `short_name: 'RPGLEReader'`, `description: 'An RPGLE source code reader'`, `display: 'standalone'`, `start_url: '/'`, `theme_color: '#20305a'`, `background_color: '#ffffff'`, icon `/icons/icon-512.png`
  - `devOptions: { enabled: true }`
  - `vite.config.ts` also sets `process.env.BROWSER = 'brave'`.
- ESLint 10 (`eslint.config.js`): ignores `dist/` and `dev-dist/`, checks `**/*.{ts,tsx}` with `js.configs.recommended`, `tseslint.configs.recommended`, `reactHooks.configs.flat.recommended`, `reactRefresh.configs.vite`, `globals.browser`, and `ecmaFeatures: { jsx: true }`. Adds `globals.node` specifically for `vite.config.ts`.

## Commands

```
npm run dev      # dev server
npm run build    # production build → dist/ (runs vite build only; no tsc step yet)
npm run lint     # eslint . (TS/TSX)
npm run preview  # preview production build
```

No test framework is configured.

## Architecture

- `index.html` — loads `/src/main.tsx` (`<title>text-reader</title>`).
- `src/main.tsx` — mounts `<App />` inside `<StrictMode>` (using `document.getElementById('root')!`) and imports `src/index.css` (currently empty).
- `src/App.tsx` — root component owning state, parsing helpers, memos, keyboard/scroll effects, and composition of UI components:
  - Local types: `OperatorKind`, `PopupRange`
  - Top-level helpers: `randomHslColor`, `scopeBackground`, `opIs`, `classifyOperator`, `parseLines`, `getPopupRange`
  - Key memos in `App`: `lineInfo`, `subroutineIndex`, `dmlLines`, `callMap`, `mainFlow`
- `src/types/rpgle.ts` — shared TypeScript interfaces and types: `LineInfo`, `IndexedLineInfo`, `PopupLine`, `CallMap`, `MainFlowEntry`, `SelectedLine`, `SearchMode`, `SearchSnippet`.
- `src/styles.ts` — exports `MARKER_COLOR` (`"#db2373"`) and the shared inline `styles` object typed with `satisfies Record<string, CSSProperties>` (no CSS modules/Tailwind).
- `src/utils/rpgle.ts` — ES module exporting only `safeSubstrRune(s: string, start: number, length: number): string`.
- `src/App.css` — className/attribute rules only: `[tabindex="0"]:focus`, `.line-row:hover`, `.popupRow:hover`, `.markerDot:hover`. (No CSS rule exists for `.subroutineMarker`.)
- `src/components/` — modular React components:
  - Row sub-components: `SubroutineBar.tsx`, `MarkerDot.tsx`, `HighlightSelected.tsx`, `LineContent.tsx`
  - Upload & main viewer: `FileUpload.tsx`, `FileViewer.tsx`
  - Modals & controls: `ScopePopup.tsx`, `SearchPopup.tsx`, `HelperPanel.tsx`, `FabGroup.tsx`
  - Side panels: `OutlinePanel.tsx`, `DmlPanel.tsx`, `CallHierarchyPanel.tsx`
- `testing/` — sample RPGLE fixtures: `LNPOST01.rpgle`, `LNPOST01_BUG.rpgle`.
- `Plans/` — planning and audit notes (`bug-report.md`, `todo.txt`).

## Non-obvious patterns

- **Always use `safeSubstrRune(s, start, length)` from `src/utils/rpgle.ts`** for column-based RPGLE parsing — it converts the string with `Array.from(s)` (Go `[]rune` semantics) before slicing. Never use `s.slice()` or `s.substring()` directly.
- Fixed-column offsets passed to `safeSubstrRune` (0-based start, length):
  - Comment flag: `safeSubstrRune(text, 6, 1) === "*"` (column 7, 1-based)
  - Subroutine name on `BEGSR`: `safeSubstrRune(text, 11, 10).trim()` (columns 12–21, 1-based)
  - RPGLE operator: `safeSubstrRune(text, 25, 10).trim()` (columns 26–35, 1-based)
  - Factor2 (DML target / `EXSR` callee): `safeSubstrRune(text, 35, 10).trim()` (columns 36–45, 1-based)
- `POPUP_KEYS` in `src/components/FileViewer.tsx` includes Thai keyboard equivalents of `r` / `R`: `new Set(["r", "R", "พ", "ฑ"])`.
- `styles.outlineItem` specifies individual `borderTop`/`borderRight`/`borderBottom`/`borderLeft: "none"` (instead of `border: "none"`) so active items overriding `borderLeft` don't mix shorthand and longhand CSS properties in React.
- Clear button uses `onClick` (single click) to call `clearAll()`; pressing `Delete` while a file is loaded also calls `clearAll()`.
- Side panels (`OutlinePanel`, `DmlPanel`, `CallHierarchyPanel`) use a flex column container with `overflow: "hidden"`, sticky `flexShrink: 0` header(s), and a scrollable `overflowY: "auto", flex: 1, minHeight: 0` body.

## Code style

- Strict TypeScript (no `any`), using `import type` for type-only imports and explicit component `*Props` interfaces.
- Uses `const` and `let` (no `var` in `src/`).
- All shared inline styles live in `src/styles.ts` (`satisfies Record<string, CSSProperties>`).
- JSDoc comments in Thai (project convention — do not translate them).

## Business Rules

### File upload and `clearAll()`
- Accepted extensions: `.txt`, `.md`, `.json`, `.csv`, `.log`, `.rpgle`, `.sqlrpgle` (case-insensitive regex `/(\.txt|\.md|\.json|\.csv|\.log|\.rpgle|\.sqlrpgle)$/i`).
- `handleFileUpload` reads `e.target.files?.[0]` and calls `clearAll()` immediately before checking `file` — cancelling the file picker also resets all state.
- `reader.onload` checks `typeof ev.target?.result === "string"` before calling `setFileText`.
- Disallowed extensions are rejected without loading content, showing: `"Please upload a text-based file (.txt, .md, .json, .csv, .log, .rpgle, .sqlrpgle)"`.
- File read failures show: `"Error reading file. Please try again."`.
- `clearAll()` (memoized via `useCallback`) resets:
  - `fileText` → `""`, `fileName` → `""`, `error` → `""`
  - `selectedLine` → `null`, `highlightedLine` → `null`
  - `showOutline` → `true`, `showDmlFilter` → `true`, `showRuler` → `false`, `showCallHierarchy` → `true`, `showHelper` → `false`, `showSearch` → `false`, `searchQuery` → `""`, `callSearchQuery` → `""`

### Line parsing (`parseLines` / `lineInfo` memo)
Each line (split on `"\n"`) is uppercased and processed in document order with running `scope` (starts at `0`) and subroutine tracking state. Every line produces a `LineInfo`:

| Field | Description |
|---|---|
| `text` | Uppercased raw line text (`rawLine.toUpperCase()`) |
| `colorScope` | Scope level used for `backgroundColor` and the `DBGxxx` label |
| `backgroundColor` | RGBA color string from `scopeBackground(colorScope)` (`""` at scope 0) |
| `marker` | `true` for scope-opening (`IF`/`DO`/`FOR`/`MONITOR`/`SELECT`), scope-closing (`END*` except `ENDSR` and `ENDCS`), and `ELSE`/`WHEN`/`OTHER` |
| `isOpenMarker` | `true` for scope-opening keywords (`IF`, `DO`, `FOR`, `MONITOR`, `SELECT`) |
| `isCloseMarker` | `true` for `END*` keywords excluding `ENDSR` and `ENDCS` |
| `subRoutineName` | Name of the currently open subroutine, or `""` |
| `subRoutineColor` | Random HSL color assigned to the subroutine bar; retained on the `ENDSR` line itself |
| `operator` | Trimmed operator from columns 26–35 (or `""` for comment/short lines) |

- **Length guard:** `text.length > 25 && text.length > 6` (note: `&& text.length > 6` is redundant since `> 25` implies `> 6`).
- **Comment skip:** if `safeSubstrRune(text, 6, 1) === "*"`, operator extraction, scope changes, and subroutine tracking are skipped.
- **Operator extraction:** `safeSubstrRune(text, 25, 10).trim()`.

### Scope rules (`classifyOperator` + `parseLines`)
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
return `rgba(${grey}, ${grey}, ${blue}, 0.6)`;
```

### Subroutine tracking
- **BEGSR:** `parseLines` matches via prefix `opIs(operator, "BEGSR")`, sets `subRoutineName` to `safeSubstrRune(text, 11, 10).trim()` (columns 12–21), and assigns a random color via `randomHslColor()` (`hsl(${h}, 70%, 45%)`).
  - *Quirk:* `parseLines` uses prefix matching (`opIs(operator, "BEGSR")`), whereas `subroutineIndex` filters by exact match (`info.operator === "BEGSR"`). If a `BEGSR` operator ever had trailing characters, it would be tracked in `parseLines` but omitted from `subroutineIndex` and uninitialized in `callMap`.
- **ENDSR:** `parseLines` matches via prefix `opIs(operator, "ENDSR")`, saves `subRoutineColor` into `subRoutineEndColor`, then clears both `subRoutineName` and `subRoutineColor`.
- Each line's stored `subRoutineColor` is `subRoutineColor || subRoutineEndColor`; `subRoutineEndColor` is immediately reset to `""` so only the `ENDSR` line retains the bar color after `subRoutineName` is cleared.

### Row visual elements
- **`SubroutineBar` (left):** 5px-wide × `1.675rem`-tall vertical bar (`borderRadius: "0px"`) in the subroutine's HSL color; transparent placeholder (`borderRadius: "50%"`) outside subroutines.
- **`MarkerDot` (left of DBG label):** 10px × 10px circular dot (`borderRadius: "50%"`) in `MARKER_COLOR` (`"#db2373"`) when `visible` is true; transparent otherwise. In the main list, clicking a visible dot (`marker === true`) calls `e.stopPropagation()` and `onToggleLine(index)`. Note: `.markerDot:hover` in `src/App.css` applies `cursor: pointer; background-color: #ffcde3 !important` on hover even for non-marker placeholders.
- **`LineContent`:** renders `DBG` + 3-digit zero-padded `colorScope` (e.g. `DBG001`) in a `<pre>` and the line `text` in a second `<pre>`, both bold when `marker === true` and shaded with `backgroundColor`.
- **`HighlightSelected` (right):** 5px-wide × `1.675rem`-tall vertical bar (`marginLeft: "auto"`, `marginRight: "0.25rem"`) in `MARKER_COLOR` when `highlightedLine === index` (transparent placeholder otherwise). Rendered in both the main list and popup rows.

### Line highlight and Alt cursor
- **Plain left-click** (`e.button === 0` with no Ctrl/Shift/Alt/Meta modifier) calls `toggleHighlight(index)`: sets `highlightedLine = index`, or clears it to `null` if the same line is clicked again. Only one line can be highlighted at a time, and highlighting is independent of the scope-block popup.
- Row hover tooltip (`title`) in `FileViewer` displays `Line {index + 1}` (1-based).
- `altHeld` tracks whether **Alt** is held (`keydown`/`keyup` on `window`). Inline style sets `cursor: altHeld ? "pointer" : "default"` as a visual hint for Alt+Click.
- *CSS override:* `.line-row:hover { cursor: pointer; }` in `src/App.css` visually overrides the non-Alt `cursor: default` whenever hovering a line row.

### Scope-block popup (`selectedLine` and `getPopupRange`)
- **Open / toggle triggers** (all call `toggleLine(index)`, toggling `selectedLine` between `{ index }` and `null`):
  - **Alt+Click** on any line row
  - Pressing `r` / `R` / `พ` / `ฑ` (`POPUP_KEYS`) while a line row is focused (`tabIndex={0}`)
  - Clicking a **marker dot** (only when `marker === true`; calls `e.stopPropagation()` so it does not trigger highlight)
- **Close triggers:** toggling the same line again, pressing **Escape** (clears `selectedLine` only — does **not** close `showHelper`), clicking the overlay, or clicking the `✕` button.
- Background scroll is locked (`document.body.style.overflow = "hidden"`) while `selectedLine` is set.
- **Block selection (`getPopupRange`) — three cases:**
  - **Case A (`colorScope > 0`):** `base = Math.max(0, clicked.colorScope)`. Walks backward to the nearest line with `colorScope === base && isOpenMarker` (unless the clicked line itself has `isOpenMarker`); walks forward to the nearest line with `colorScope === base && isCloseMarker` (unless the clicked line itself has `isCloseMarker`). Stops early if any line's `colorScope < base`.
  - **Case B (`colorScope === 0`, inside a named subroutine or on the `ENDSR` line):** bound to the `BEGSR`…`ENDSR` block of that subroutine. `ENDSR` detection: `clicked.subRoutineName === "" && clicked.subRoutineColor !== "" && clickedIndex > 0 && lineInfo[clickedIndex - 1].subRoutineName !== ""`.
  - **Case C (`colorScope === 0`, Main scope):** walks outward while adjacent lines are not inside any subroutine (`subRoutineName === "" && subRoutineColor === ""`). Includes higher-DBG lines nested within Main scope.
- **Popup display (`ScopePopup`):**
  - Header: `DBG{pad3(popupBase)} or higher · {N} line(s) | {popupSubRoutine || "Main"}`.
  - Marker dots inside the popup are shown in `MARKER_COLOR` only when `line.colorScope === clicked.colorScope`; other marker dots are transparent.
  - Popup rows also render `<HighlightSelected visible={highlightedLine === line.index} />`.

### Clear button and Delete shortcut
Single click (`onClick`) on the Clear button, or pressing `Delete` while `fileText` is non-empty (and focus is not inside an `<input>`, `<textarea>`, or `contentEditable` element), invokes `clearAll()` (see [File upload and `clearAll()`](#file-upload-and-clearall)).

### FAB group (`FabGroup`)
Fixed at bottom-left (`bottom: "1.5rem"`, `left: "1.5rem"`). **Help** is always visible; the remaining buttons render only when `hasFile` (`Boolean(fileText)`) is true. Active buttons apply `styles.fabButtonActive`.

| Button | State toggled | Default |
|---|---|---|
| Help | `showHelper` | `false` |
| Search | `showSearch` | `false` |
| Ruler | `showRuler` | `false` |
| DML | `showDmlFilter` | `true` |
| Outline | `showOutline` | `true` |
| Calls | `showCallHierarchy` | `true` |

### Search popup (`SearchPopup`)
- Controlled by `showSearch`, `searchQuery`, and `mode: SearchMode` (`"all"`, extensible for future filter modes).
- **Open triggers:** `Search` button in `FabGroup` (when a file is loaded), or `Ctrl+F` / `Cmd+F` (calls `e.preventDefault()` when `fileText` is non-empty).
- **Close triggers:** pressing **Escape** (closes both `selectedLine` and `showSearch`), clicking the overlay, or clicking `✕`. Preserves the last `searchQuery` across open/close; resets on `clearAll()`.
- Background scroll is locked (`document.body.style.overflow = "hidden"`) while `selectedLine || showSearch` is active.
- **Matching & context:** case-insensitive substring search against `lineInfo[i].text`. Each match includes `-2` to `+2` surrounding lines (clamped to file bounds); overlapping or adjacent ranges (`start <= prev.end + 1`) merge into a single contiguous `SearchSnippet`.
- **Snippet header:** displays the subroutine name resolved by `getSubroutineLabel(lineInfo, index)` (`"Main"` outside subroutines; handles `ENDSR` via `lineInfo[index - 1].subRoutineName`). Merged snippets spanning multiple subroutines join unique labels with `" / "`.
- **Row display:** `#0001` 1-based line number, `SubroutineBar`, `MarkerDot`, `DBGxxx` badge, and line text with matched substrings wrapped in `<mark>` and matching rows tinted. Merged snippets are separated by a divider.
- **Click behavior:** smoothly scrolls to `[data-line-index]` (`block: "center"`), calls `onSelectLine` (`toggleHighlight`), and closes the popup.
- **Empty states:** `"Type a name or keyword to search"` and `"No matches found for \"...\""`.

### Ruler
- Controlled by `showRuler` state; rendered inside `FileViewer` only for the currently highlighted line (`highlightedLine === index`).
- Renders a row immediately **above** the highlighted line mirroring normal row layout (5px spacer, 10px spacer with `marginLeft: "1rem"`, hidden `DBG000` ghost `<pre>` for alignment).
- Displays the RPGLE fixed-format column header: `"     CL0N01Factor1+++++++Opcode(E)+Factor2+++++++Result++++++++Len++D+HiLoEq....Comments"`.
- Text color: `#3b5bdb`; background: `#f0f4ff`; bottom border: `1px solid #c8d8ff`.

### Outline / Main Flow panel (`OutlinePanel`)
- Controlled by `showOutline` state; fixed top-right (`top: "2.5rem"`, `right: "1.5rem"`) when a file is loaded, with a sticky header and scrollable body.
- Header: `"Main Flow"`.
- Backed by `mainFlow` (Main-scope `EXSR` calls where `info.subRoutineName === "" && /^EXSR/.test(info.operator)`), deduplicated inside `OutlinePanel` into `uniqueMainFlow` (keeps the first occurrence per `calleeName`), plus `callMap` and `subroutineIndex`.
- Empty states:
  - When `highlightedLine === null`: `"Click a line to trace flow naja"`
  - When `uniqueMainFlow.length === 0`: `"No EXSR calls in Main scope"`
- Renders a recursive, cycle-safe call tree using local helpers:
  - `srIsDescendant(target, rootSr, visited)` — checks whether `target` is reachable from `rootSr` in `callMap`.
  - `renderCallTree(srName, depth, activePath, visited)` — recursively renders child callees prefixed with `↳ `, indented by `depth * 1.5rem`, cloning `visited` per branch.
  - `buildActivePath(rootSr)` — DFS returning the path from top-level `rootSr` down to `activeSr`.
- Active path highlighting (bold `MARKER_COLOR` with `borderLeft: "3px solid #db2373"`):
  - When `highlightedLine` is inside a subroutine (`subRoutineName !== ""`), `activeSr` is that subroutine; matching top-level entries (direct or descendant) and their DFS path to `activeSr` are highlighted.
  - When `highlightedLine` is in Main scope, the nearest preceding `uniqueMainFlow` entry (`entry.lineIndex <= highlightedLine`) determines `activeMainCallee`, and the entry matching `activeMainCallee` is highlighted.
- Click behavior:
  - Top-level nodes scroll smoothly (`block: "center"`) to the `EXSR` call site in Main scope and call `onToggleHighlight(lineIndex)`.
  - Child `↳ callee` nodes look up the callee in `subroutineIndex`; if found, they scroll to its `BEGSR` line and call `onToggleHighlight(calleeInfo.lineIndex)`.

### DML / Smart Search panel (`DmlPanel`)
- Controlled by `showDmlFilter` state; fixed bottom-right (`bottom: "2rem"`, `right: "1.5rem"`) when a file is loaded, with a sticky header and scrollable body.
- Header: `"DML Operations"`.
- Populated by `dmlLines` memo: lines whose `operator` matches `/^(WRITE|UPDATE|DELETE)/`.
- Each item shows the 1-based line number (`#0001` format), `operator`, and Factor2 extracted via `safeSubstrRune(info.text, 35, 10).trim()` (columns 36–45, shown when non-empty).
- Clicking an item scrolls to `[data-line-index]` (smooth, block center) and calls `onToggleHighlight(info.lineIndex)`.
- Empty state: `"No WRITE / UPDATE / DELETE found"`.

### Call Hierarchy panel (`CallHierarchyPanel`)
- Controlled by `showCallHierarchy` state; fixed top-left (`top: "2.5rem"`, `left: "1.5rem"`) when a file is loaded, with sticky headers and a scrollable body.
- Header: `"Call Hierarchy (Subroutine)"`, followed by a second dark sub-header displaying `fileName` (`backgroundColor: "#111"`, `color: "#cccccc"`), and a sticky search bar (`callSearchQuery`, reset on `clearAll()`).
- Search bar filtering: case-insensitive substring match against both parent subroutine names and direct callees (if the parent name matches, all its callees remain visible; if only callee(s) match, only the matching callee(s) are shown). Shows `"No matching subroutines"` when nothing matches.
- Populated by `subroutineIndex` and `callMap` memo:
  - `callMap` is initialized with every `subRoutineName` in `subroutineIndex` mapped to `[]`.
  - For every line inside a named subroutine (`info.subRoutineName`) whose `operator` matches `/^EXSR/`, the callee is extracted via `safeSubstrRune(info.text, 35, 10).trim()` (columns 36–45) and appended if non-empty and not already present.
- Renders each subroutine as a parent button (scrolls + highlights its `BEGSR` line) and its direct callees as indented child buttons prefixed with `↳ ` (scrolls + highlights the callee's `BEGSR` line if found in `subroutineIndex`).
- Empty state: `"No subroutines found"`.

### Helper panel (`HelperPanel`)
- Controlled by `showHelper` state; modal overlay (`helperOverlay`).
- Header: `"Keyboard Shortcuts"`.
- Closed by clicking the overlay or the `✕` button (note: **Escape** does not close this modal).
- Displays a table of keyboard shortcuts:

| Key | Action |
|---|---|
| Ctrl + F | Open search popup |
| Alt + Click | Open scope-block popup |
| r / R | Open popup on focused line |
| พ / ฑ | Open popup (Thai keyboard) |
| Click marker dot | Open popup on that line |
| Escape | Close popup / search |
| Click overlay | Close popup / search |
| Click ✕ | Close popup / search |
| Click line | Highlight line |
| Click same line | Remove highlight |

## BOB Plans

Store all BOB plans in the `Plans/` folder instead of the project root.
