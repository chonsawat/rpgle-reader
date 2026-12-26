# Bug Report & Fix Plan

Audit of `rpgle-reader-refactor` (including items noted in [todo.txt](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/Plans/todo.txt) and checks against [LNPOST01.rpgle](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/testing/LNPOST01.rpgle)).

---

## Summary

| # | Severity | Area | Issue |
|---|---|---|---|
| 1 | Critical | `App.jsx` | `BEGSR` prefix vs exact match causes `TypeError` crash in `callMap` |
| 2 | Critical | `eslint.config.js` | `npm run lint` fails with 33 errors / 4 warnings (`dev-dist/` & `vite.config.js`) |
| 3 | High | `OutlinePanel.jsx` | Main Flow highlights wrong/unrelated subroutines & active paths (`todo.txt` #1) |
| 4 | High | `App.jsx` / `OutlinePanel.jsx` | Main Flow shows duplicate entries when the same subroutine / DML flow is referenced multiple times (`todo.txt` #2) |
| 5 | High | `App.jsx` | `classifyOperator` misclassifies `FORCE` as `FOR` loop opener and allows negative `scope` |
| 6 | High | `App.jsx` | `parseLines` does not verify column 6 (`C`-spec), so non-C-spec lines can corrupt scope, subroutines, and DML |
| 7 | High | `App.jsx` | DML and `EXSR` prefix matching falsely matches opcodes like `WRITELN`, `UPDATED`, `EXSR2` |
| 8 | High | `App.jsx` | `parseLines` leaves trailing `\r` characters on Windows CRLF files |
| 9 | Medium | `App.jsx` | `getPopupRange` mis-detects `ENDSR` / `BEGSR` when `colorScope > 0` (unclosed block) |
| 10 | Medium | `FileViewer.jsx` / `styles.js` | Code lines wrap (`pre-wrap`) while Ruler does not (`pre`), breaking column alignment |
| 11 | Medium | `App.css` | `.markerDot:hover` highlights empty placeholder dots even where clicking does nothing |
| 12 | Medium | `App.css` / `FileViewer.jsx` | `.line-row:hover` overrides the Alt-key cursor hint (`cursor: default`) |
| 13 | Medium | `App.jsx` | `altHeld` gets stuck `true` after `Alt+Tab` / window blur |
| 14 | Medium | `FileViewer.jsx` | `POPUP_KEYS` triggers on `Ctrl+R` / `Cmd+R` / `Alt+R` while a line row is focused |
| 15 | Medium | `App.jsx` / `HelperPanel.jsx` | `Escape` does not close `HelperPanel`, and background scroll is not locked while it is open |
| 16 | Medium | `OutlinePanel.jsx` / `DmlPanel.jsx` / `CallHierarchyPanel.jsx` | Clicking a navigation item pointing to the already-highlighted line removes the highlight |
| 17 | Medium | `styles.js` / panel components | Fixed side panels overlap each other and the main viewer on smaller viewports |
| 18 | Medium | `vite.config.js` | `public/icons/icon-192.png` is referenced in `includeAssets` but does not exist |
| 19 | Low | `App.jsx` / `FileUpload.jsx` | Empty (0-byte) files silently stay on upload screen; cancelling picker clears existing error/state; re-selecting same invalid file skips `onChange` |
| 20 | Low | `App.jsx` / `OutlinePanel.jsx` / `CallHierarchyPanel.jsx` | Dead/minor issues (`text.length > 6`, unused `mainFlow.children`, array index keys, empty `BEGSR` name, unresolved `EXSR` callees, empty `fileName` header, `popupColorScope` not clamped) |
| 21 | Low | `index.html` / `HelperPanel.jsx` / `App.jsx` | Mismatched `<title>`, missing dialog ARIA attributes on `HelperPanel`, full-file `toUpperCase()` on non-RPGLE text files, `test` file comment quirk |

---

## Critical Bugs

### 1. `TypeError` crash when `BEGSR` has trailing characters
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L74-L77), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L193-L198), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L209-L222)
- **Cause:** `parseLines` detects subroutine start with prefix matching (`opIs(operator, "BEGSR")`), whereas `subroutineIndex` filters with exact matching (`info.operator === "BEGSR"`). If an operator starts with `BEGSR` and has trailing characters (e.g. `BEGSRX`), `subroutineIndex` omits it, leaving `map[info.subRoutineName]` as `undefined`. The next `EXSR` inside that subroutine throws `TypeError: Cannot read properties of undefined (reading 'includes')`.
- **How to Fix:**
  1. Match `BEGSR` and `ENDSR` with the exact same rule in both `parseLines` and `subroutineIndex` (exact match after trimming, or helper `baseOpcode(operator) === "BEGSR"`).
  2. Guard `callMap` initialization defensively:
     ```js
     if (info.subRoutineName && isExactOp(info.operator, "EXSR")) {
       const target = safeSubstrRune(info.text, 35, 10).trim();
       if (target) {
         if (!map[info.subRoutineName]) map[info.subRoutineName] = [];
         if (!map[info.subRoutineName].includes(target)) {
           map[info.subRoutineName].push(target);
         }
       }
     }
     ```

### 2. `npm run lint` fails on `dev-dist/` and `vite.config.js`
- **Where:** [eslint.config.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/eslint.config.js#L8-L20), [vite.config.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/vite.config.js#L5)
- **Cause:** `npm run lint` runs `eslint .`, which only ignores `dist/` (not `dev-dist/` generated by `vite-plugin-pwa` with `devOptions: { enabled: true }`) and applies `globals.browser` to Node config files like `vite.config.js` (`'process' is not defined`).
- **How to Fix:** Update `eslint.config.js` to ignore `dev-dist/` and add Node globals for `vite.config.js`:
  ```js
  export default defineConfig([
    globalIgnores(['dist', 'dev-dist']),
    {
      files: ['**/*.{js,jsx}'],
      extends: [
        js.configs.recommended,
        reactHooks.configs.flat.recommended,
        reactRefresh.configs.vite,
      ],
      languageOptions: {
        globals: globals.browser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
    },
    {
      files: ['vite.config.js'],
      languageOptions: {
        globals: globals.node,
      },
    },
  ])
  ```

---

## High Severity Bugs

### 3. Main Flow highlights subroutines that do not contain the selected line (`todo.txt` #1)
- **Where:** [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L22-L106)
- **Causes (multiple interacting bugs):**
  1. **`ENDSR` lines are treated as Main scope:** `parseLines` clears `subRoutineName` to `""` on the `ENDSR` line itself. Clicking `ENDSR` makes `activeSr === null`, so `OutlinePanel` falls into the `else` branch and highlights the nearest preceding `EXSR` in Main scope (in `LNPOST01.rpgle`, clicking `ENDSR` of `SRINIT` highlights `SRTERM`).
  2. **Comments / O-specs / blanks between or after subroutines are treated as Main scope:** Clicking a separator comment between `SRINIT` and `SRHDRCHK` (lines 198–200 of `LNPOST01.rpgle`) or any O-spec line (lines 560–602) has `subRoutineName === ""` and `highlightedLine > lastMainExsr.lineIndex`, so `activeMainIdx` highlights `SRTERM` even though the selected line is outside `SRTERM`.
  3. **Flat `activePath.includes(callee)` highlights sibling branches:** In a diamond call graph (`A -> B -> D` and `A -> C -> D`), `buildActivePath("A")` returns `["A", "B", "D"]`. Because `renderCallTree` checks `activePath.includes(callee)`, `D` is highlighted under **both** `B` and `C` even though only `B -> D` is on the path.
  4. **Transitive callers all highlight together:** In `LNPOST01.rpgle`, `SRPRTERR` is called by `Main`, `SRINIT`, `SRHDRCHK`, `SRTRLCHK`, and `SRPRCDTL`. Selecting any line in `SRPRTERR` highlights all 5 top-level flows at once — this is accurate for static reachability, *but* confusing when paired with bugs 1–3.
- **How to Fix:**
  1. Track `endsrSrName` (or keep a `displaySubRoutineName` field on `ENDSR` rows) so `OutlinePanel` resolves `activeSr` on `ENDSR` lines.
  2. Restrict `activeMainIdx` fallback to actual Main-scope C-spec lines (not O-specs, D-specs, or inter-subroutine comments), and prefer exact match when the selected line is an `EXSR` call site itself.
  3. Pass the **edge/path index** (or match `activePath[depth] === callee` instead of `activePath.includes(callee)`) in `renderCallTree` so only the exact DFS path is highlighted.
  4. Clearly distinguish direct match (`calleeName === activeSr`) vs caller/ancestor highlighting (e.g. subtle secondary highlight for transitive callers, primary highlight for the actual `activeSr` line/subroutine).

### 4. Main Flow shows duplicate entries for repeated `EXSR` / DML flows (`todo.txt` #2)
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L225-L234), [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L90-L115)
- **Cause:**
  - `mainFlow` maps every `EXSR` line in Main scope directly without deduplicating by `calleeName`. If Main calls `EXSR SRPRTERR` in 3 separate `IF`/`WHEN` branches, Main Flow renders 3 identical top-level `SRPRTERR` trees.
  - When jumping from `DmlPanel` to a repeated DML target (e.g., 3 `WRITE RREPORT` statements under different conditions in a shared subroutine), every caller flow reaching that subroutine lights up as duplicate flows in Main Flow.
- **How to Fix:**
  1. Deduplicate `mainFlow` by `calleeName` (storing `lineIndexes: number[]` or first `lineIndex` + occurrence count badge like `×3`) if the panel is meant to show unique flows.
  2. Or if keeping per-call-site order is desired, group duplicate `calleeName` entries or allow stepping through call sites (`lineIndexes`) while highlighting only the active call site/flow.

### 5. `classifyOperator` misclassifies `FORCE` as a loop opener and allows negative `scope`
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L34-L42), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L71-L72), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L19-L24)
- **Cause:**
  - `opIs(operator, "IF", "DO", "FOR", "MONITOR", "SELECT")` matches by prefix, so the valid RPGLE opcode `FORCE` (force next read) matches `"FOR"` and permanently increments `scope += 1` with no closing `ENDFOR`.
  - Unmatched `END*` keywords decrement `scope` below `0` (`-1`, `-2`, …). When `colorScope < 0`:
    - `DBG` label renders `DBG0-1` (`String(-1).padStart(3, "0")`).
    - `scopeBackground(-1)` computes `blue = 250 - (-1) * 50 = 300`, producing invalid `rgba(255, 255, 300, 0.6)`.
    - `getPopupRange` clamps `base = Math.max(0, clicked.colorScope)` and falls out of Case A into Case B/C.
- **How to Fix:**
  1. Write a helper `getBaseOpcode(operator)` that strips any operation extender (e.g. `MULT(H)` → `MULT`, `CHAIN(E)` → `CHAIN`) and match against explicit opcode sets:
     - Openers: `IF`, `IFEQ`, `IFNE`, `IFGT`, `IFLT`, `IFGE`, `IFLE`, `DO`, `DOU`, `DOUEQ`, `DOUNE`, `DOUGT`, `DOULT`, `DOUGE`, `DOULE`, `DOW`, `DOWEQ`, `DOWNE`, `DOWGT`, `DOWLT`, `DOWGE`, `DOWLE`, `FOR`, `MONITOR`, `SELECT`, `CAS` (if applicable).
     - Closers: `END`, `ENDIF`, `ENDDO`, `ENDFOR`, `ENDMON`, `ENDSL` (explicit allowlist instead of excluding only `ENDSR`/`ENDCS`).
     - Branching: `ELSE`, `ELSEIF`, `WHEN`, `WHENEQ`, `WHENNE`, `WHENGT`, `WHENLT`, `WHENGE`, `WHENLE`, `OTHER`, `ON-ERROR`.
  2. Guard against negative scope in `parseLines`:
     ```js
     if (kind.scopeDelta === -1) {
       colorScope = scope;
       scope = Math.max(0, scope - 1);
     }
     ```

### 6. `parseLines` does not check column 6 (spec type `C`)
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L61-L85)
- **Cause:** `parseLines` only checks column 7 (`*` comment flag), ignoring column 6 (RPGLE specification type: `H`, `F`, `D`, `I`, `C`, `O`, `P`). Any `H`/`F`/`D`/`I`/`O` line whose columns 26–35 start with `IF`, `DO`, `FOR`, `END`, `WRITE`, `UPDATE`, `DELETE`, `BEGSR`, `ENDSR`, or `EXSR` is falsely parsed as a C-spec instruction.
- **How to Fix:** Check column 6 (`const specType = safeSubstrRune(text, 5, 1);`) and only extract operators / update scope / track subroutines when `specType === "C"` (and `safeSubstrRune(text, 6, 1) !== "*"`).

### 7. DML and `EXSR` regex prefix matching can match unrelated opcodes
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L204), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L215), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L228)
- **Cause:** `/^(WRITE|UPDATE|DELETE)/` and `/^EXSR/` match any operator starting with those strings (e.g. `WRITELN`, `UPDATED`, `DELETED`, `EXSR2`).
- **How to Fix:** Anchor the end (allowing optional extenders like `(E)`):
  ```js
  const DML_REGEX = /^(WRITE|UPDATE|DELETE)(\(.*\))?$/;
  const EXSR_REGEX = /^EXSR$/;
  ```

### 8. Windows CRLF (`\r\n`) leaves trailing `\r` on every line
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L48)
- **Cause:** `fileText.split("\n")` leaves trailing `\r` on CRLF files (such as `testing/LNPOST01.rpgle`). A 25-character line with `\r` becomes length 26 and passes `text.length > 25`, and copied text retains stray `\r` characters.
- **How to Fix:** Normalize line endings before splitting:
  ```js
  const lines = fileText ? fileText.replace(/\r\n?/g, "\n").split("\n") : [];
  ```

---

## Medium Severity Bugs

### 9. `getPopupRange` mis-handles `BEGSR` / `ENDSR` when `colorScope > 0`
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L117-L163)
- **Cause:** If a subroutine (or preceding Main block) has an unclosed `IF`/`DO`/`SELECT`, the `ENDSR` or `BEGSR` line has `colorScope > 0`. `getPopupRange` enters Case A (`base > 0`) instead of Case B and can walk across subroutine boundaries.
- **How to Fix:** Check subroutine boundaries (`BEGSR` / `ENDSR`) or reset `scope = 0` with a warning when encountering `BEGSR` / `ENDSR` while `scope > 0`, and clamp Case A walks so they do not cross subroutine boundaries.

### 10. Ruler and code lines misalign on long lines
- **Where:** [FileViewer.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/FileViewer.jsx#L31-L43), [styles.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/styles.js#L106-L116)
- **Cause:** The Ruler `<pre>` uses `whiteSpace: "pre"` inside an `overflowX: "auto"` row, while `styles.textArea` (used by `LineContent`) uses `whiteSpace: "pre-wrap"` and `wordBreak: "break-word"`. Long RPGLE lines wrap instead of scrolling horizontally, breaking alignment with the Ruler columns. The Ruler row also omits the trailing `5px` `HighlightSelected` spacer.
- **How to Fix:** Switch `styles.textArea` to `whiteSpace: "pre"` / `wordBreak: "normal"` (matching `styles.popupPre`), make the container/row horizontally scrollable together, and add the trailing `5px` spacer (`marginLeft: "auto", marginRight: "0.25rem"`) to the Ruler row.

### 11. Empty `MarkerDot` placeholders show pink hover & pointer cursor
- **Where:** [App.css](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.css#L14-L17), [MarkerDot.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/MarkerDot.jsx#L4-L17)
- **Cause:** `.markerDot:hover` forces `cursor: pointer; background-color: #ffcde3 !important;` on every dot, including non-marker transparent placeholders and non-clickable dots inside `ScopePopup`.
- **How to Fix:** Apply the hover class only when `visible && onClick` (e.g. `className={visible && onClick ? "markerDot" : undefined}`), and drop `!important` if inline hover state or a dedicated `.markerDot--interactive` class is used.

### 12. `.line-row:hover` overrides the Alt-key cursor hint
- **Where:** [App.css](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.css#L5-L8), [FileViewer.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/FileViewer.jsx#L56-L60)
- **Cause:** Inline style sets `cursor: altHeld ? "pointer" : "default"`, but `.line-row:hover { cursor: pointer; }` always forces a pointer cursor when hovering any line row.
- **How to Fix:** Remove `cursor: pointer;` from `.line-row:hover` in `src/App.css` so the `altHeld` inline cursor works as intended (or remove `altHeld` state if pointer cursor on hover is preferred).

### 13. `altHeld` stays stuck `true` after `Alt+Tab` or window blur
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L249-L263)
- **Cause:** When the user switches windows with `Alt+Tab`, the `keyup` event for `Alt` is delivered to the other window, leaving `altHeld === true`.
- **How to Fix:** Listen to `window` `"blur"` and call `setAltHeld(false)`:
  ```js
  const onBlur = () => setAltHeld(false);
  window.addEventListener("blur", onBlur);
  // remove in cleanup
  ```

### 14. `POPUP_KEYS` triggers on `Ctrl+R` / `Cmd+R` / `Alt+R`
- **Where:** [FileViewer.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/FileViewer.jsx#L54)
- **Cause:** `onKeyDown={(e) => { if (POPUP_KEYS.has(e.key)) onToggleLine(index); }}` does not ignore modifier keys, so browser reload shortcuts (`Ctrl+R`, `Cmd+R`) toggle the scope popup when a row has focus.
- **How to Fix:** Guard against modifiers:
  ```js
  onKeyDown={(e) => {
    if (!e.ctrlKey && !e.metaKey && !e.altKey && POPUP_KEYS.has(e.key)) {
      onToggleLine(index);
    }
  }}
  ```

### 15. `HelperPanel` is not closed by `Escape` and does not lock body scroll
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L251), [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L265-L268), [HelperPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/HelperPanel.jsx#L5-L6)
- **Cause:** `Escape` only calls `setSelectedLine(null)`, and the scroll-lock effect only checks `selectedLine`.
- **How to Fix:**
  1. In `onKeyDown`: close `showHelper` as well when pressing `Escape` (closing topmost modal first if both are open):
     ```js
     if (e.key === "Escape") {
       setShowHelper(false);
       setSelectedLine(null);
     }
     ```
  2. Lock body scroll when either modal is open:
     ```js
     document.body.style.overflow = selectedLine || showHelper ? "hidden" : "";
     ```
     (with `[selectedLine, showHelper]` dependency array).

### 16. Jumping from side panels un-highlights the line if it is already highlighted
- **Where:** [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L38-L41), [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L104-L107), [DmlPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/DmlPanel.jsx#L17-L20), [CallHierarchyPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/CallHierarchyPanel.jsx#L18-L21), [CallHierarchyPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/CallHierarchyPanel.jsx#L32-L35)
- **Cause:** All three navigation panels call `toggleHighlight(lineIndex)`. Clicking an item whose target line is already selected scrolls to it and then *removes* the highlight (which also clears `Main Flow` context).
- **How to Fix:** Pass a dedicated `onJumpToLine` handler (calling `setHighlightedLine(lineIndex)` instead of toggling) to `OutlinePanel`, `DmlPanel`, and `CallHierarchyPanel`.

### 17. Fixed side panels overlap each other and the main viewer on smaller screens
- **Where:** [styles.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/styles.js#L8-L14), [styles.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/styles.js#L204-L216), [styles.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/styles.js#L244-L252)
- **Cause:**
  - Side panels are `position: "fixed"` with `width: "220px"` and `maxHeight: "43vh"`.
  - When viewport width `< ~1100px`, the `20vw` side margins around `maxWidth: "60vw"` are narrower than `220px + 1.5rem`, so panels cover the RPGLE source code.
  - When viewport height `< ~700px`, `CallHierarchyPanel` (top-left) overlaps `FabGroup` (bottom-left), and when height `< ~515px`, `OutlinePanel` overlaps `DmlPanel`.
- **How to Fix:** Move from fixed overlays to a CSS Grid / Flexbox layout (`[left sidebar] [main viewer] [right sidebar]`) with collapsible drawers on narrow screens, or clamp panel `maxHeight` using `calc(...)` to avoid vertical collision.

### 18. Missing PWA asset `public/icons/icon-192.png`
- **Where:** [vite.config.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/vite.config.js#L13), [vite.config.js](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/vite.config.js#L25-L27)
- **Cause:** `includeAssets` lists `'icons/icon-192.png'`, but `public/icons/` only contains `icon-512.png`. The manifest also omits a `192x192` icon entry.
- **How to Fix:** Generate `public/icons/icon-192.png` and add `{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }` to `manifest.icons` (or remove `'icons/icon-192.png'` from `includeAssets`).

---

## Low Severity / Polish

### 19. File upload edge cases
- **Where:** [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L287-L304), [FileUpload.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/FileUpload.jsx#L8-L14)
- **Issues:**
  - Uploading a valid 0-byte empty file keeps `!fileText` truthy, silently leaving the user on the upload screen with no feedback.
  - `e.target.files[0]` throws if `e.target.files` is null; cancelling the picker calls `clearAll()`, wiping any previous file/error.
  - `<input type="file">` value is never cleared, so re-selecting the same invalid file after an error does not fire `onChange`.
- **How to Fix:** Use `const file = e.target.files?.[0];`, return early before `clearAll()` if no file was chosen (if preserving current view on cancel is desired), reset `e.target.value = ""` after reading `file`, and track `hasFileLoaded` or check `fileText !== null` instead of `!fileText` if empty files should open.

### 20. Minor logic & dead-code items
- **Redundant guard** in [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L62): `text.length > 25 && text.length > 6` → simplify to `text.length > 25`.
- **Unused property** in [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L230): `mainFlow` computes `children: callMap[calleeName] ?? []`, which is never read anywhere.
- **Empty `BEGSR` name** in [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L75) & [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L196): A malformed `BEGSR` with blank columns 12–21 inserts `""` into `subroutineIndex` and renders an empty button in `CallHierarchyPanel`. Guard with `info.subRoutineName !== ""`.
- **Unresolved `EXSR` callees** in [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L26-L42) & [CallHierarchyPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/CallHierarchyPanel.jsx#L25-L38): If a callee is not defined in `subroutineIndex`, clicking does nothing with no visual cue. Style unresolved callees as disabled/muted with a tooltip (e.g. `"Not defined in this file"`).
- **Empty `fileName` bar** in [CallHierarchyPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/CallHierarchyPanel.jsx#L7): Guard with `{fileName && <div>...</div>}`.
- **Unclamped `popupColorScope`** in [App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L244): Uses raw `clicked.colorScope` while `popupBase` clamps negative values to `0`. Reuse `popupBase` once negative scope is prevented.
- **Array index keys** in [OutlinePanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/OutlinePanel.jsx#L101): Use `key={lineIndex}` instead of `key={idx}`.

### 21. Metadata, accessibility, and sample file quirks
- **[index.html](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/index.html#L7):** `<title>text-reader</title>` does not match PWA manifest (`RPGLE Reader`).
- **[HelperPanel.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/components/HelperPanel.jsx#L5-L6):** Missing `role="dialog"` and `aria-modal="true"` (present on `ScopePopup`).
- **[App.jsx](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/src/App.jsx#L57):** `rawLine.toUpperCase()` uppercases non-RPGLE files (`.txt`, `.md`, `.json`, `.csv`, `.log`) as well as RPGLE string literals and comments. Consider preserving original casing for display (or only uppercasing for non-RPGLE parsing comparisons).
- **[LNPOST01.rpgle](file:///d:/Media/Silverlake/APP/rpgle-reader-refactor/testing/LNPOST01.rpgle#L1-L6):** Header/separator comment lines place `*` in **column 6** (index 5) rather than standard RPGLE **column 7** (index 6), unlike line 243 (`C*N01...`). This is a quirk in the test fixture itself — keep column 7 as the standard rule unless intentionally adding a fallback for column-6 `*` comments.
