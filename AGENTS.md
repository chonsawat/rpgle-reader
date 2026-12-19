# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Stack

React 19 + Vite 8, plain JS/JSX (no TypeScript). `"type": "module"` in `package.json`.

## Commands

```
npm run dev      # dev server
npm run build    # production build → dist/
npm run lint     # eslint . (JS/JSX only, no TypeScript)
npm run preview  # preview production build
```

No test framework is configured.

## Architecture

- `src/App.jsx` — single component, all logic and UI; inline `styles` object (no CSS modules/Tailwind); imports `src/App.css` for className-based rules (`.line-row`, `.subroutineMarker`, `.markerDot`, `.popupRow`)
- `src/utils/rpgle.js` — ES module with `safeSubstrRune`, `unique`, `pad3`
- `src/convert.js` — standalone CJS Node script (`require`); **not part of the Vite bundle** despite sitting in `src/`

## Non-obvious patterns

- **Always use `safeSubstrRune(s, start, length)` from `src/utils/rpgle.js`** for column-based RPGLE parsing — it converts the string to `Array.from(s)` (Go `[]rune` semantics) before slicing. Never use `s.slice()` or `s.substring()` directly.
- RPGLE operator is extracted from fixed column 25, length 10: `safeSubstrRune(text, 25, 10).trim()`. Column 7 (`safeSubstrRune(text, 6, 1) === "*"`) marks a comment line to skip.
- Scope +1 keywords (prefix match): `IF`, `DO`, `FOR` (3 chars), `MONITOR` (7), `SELECT` (6). Scope −1: `END*` except `ENDSR` / `ENDCS`. Marker-only (no scope change): `ELSE`, `WHEN`, `OTHER`.
- Background colour formula: `rgba(255 - ((scope%17)+1)*15, same, 250 - floor(scope/17)*50, 0.6)`.
- Clear button uses `onClick` (single click to clear).
- `src/convert.js` uses `require` and cannot be imported from JSX; functions are duplicated in `src/utils/rpgle.js` for browser use.

## Code style

- Mix of `var` and `const` (match the surrounding block).
- All component styles are defined in a single `const styles = { ... }` object at the bottom of `App.jsx`.
- JSDoc comments in Thai (project convention — do not translate them).

## Business Rule

### File upload
- Accepted extensions: `.txt`, `.md`, `.json`, `.csv`, `.log`, `.rpgle`, `.sqlrpgle` (case-insensitive).
- Any other extension is rejected with an error message; no file content is loaded.
- Uploading a new file resets all state: `fileText`, `fileName`, `error`, `selectedLine`, and `highlightedLine`.

### Line parsing (`lineInfo` memo)
Each line is processed in document order with a running `scope` counter (starts at 0). Every line produces:

| Field | Description |
|---|---|
| `text` | Uppercased raw line text |
| `colorScope` | Scope level used to compute background colour |
| `backgroundColor` | RGBA colour string (empty string at scope 0) |
| `marker` | `true` when the line carries a structural keyword (IF/DO/FOR/MONITOR/SELECT, ELSE/WHEN/OTHER, END*) |
| `isOpenMarker` | `true` when the operator is a scope-opening keyword (IF/DO/FOR/MONITOR/SELECT) |
| `isCloseMarker` | `true` when the operator is a scope-closing END* keyword (excluding ENDSR) |
| `subRoutineName` | Name of the currently open subroutine, or `""` |
| `subRoutineColor` | Random HSL colour assigned to the subroutine bar; captured on ENDSR too (for the closing line) |

**Comment skip:** if `safeSubstrRune(text, 6, 1) === "*"` the line is a comment — operator extraction and scope changes are skipped entirely.

**Minimum length guard:** operator extraction only runs when `text.length > 25 && text.length > 6`.

**Operator extraction:** `operator = safeSubstrRune(text, 25, 10).trim()` (columns 26–35, 1-based).

### Scope rules

| Condition | `scope` change | `colorScope` |
|---|---|---|
| Operator prefix is `IF`, `DO`, `FOR` (3), `MONITOR` (7), or `SELECT` (6) | `scope += 1` *before* colour is captured | `scope` after increment |
| Operator prefix is `ELSE`, `WHEN`, or `OTHER` | none | current `scope` |
| Operator starts with `END` **and** is not `ENDSR` or `ENDCS` | `scope -= 1` *after* colour is captured | `scope + 1` (the scope before decrement) |
| All other non-comment lines | none | current `scope` |

All scope-changing / ELSE-like keywords also set `marker = true`.

### Background colour formula
```
color = 255 - ((colorScope % 17) + 1) * 15
shift = 250 - Math.floor(colorScope / 17) * 50
backgroundColor = colorScope !== 0
  ? `rgba(${color}, ${color}, ${shift}, 0.6)`
  : ""          // scope 0 → no background tint
```

### Subroutine tracking
- **BEGSR:** `subRoutineName` is set to `safeSubstrRune(text, 11, 10).trim()` (the SR name from columns 12–21); a new random HSL colour is assigned to `subRoutineColor`.
- **ENDSR:** `subRoutineEndColor` is captured from `subRoutineColor` (so the ENDSR line itself gets the colour), then both `subRoutineName` and `subRoutineColor` are cleared.
- Each line's rendered `lineSubRoutineColor` = `subRoutineColor || subRoutineEndColor`; `subRoutineEndColor` is then reset to `""` so only the ENDSR line receives it.
- Lines inside a subroutine render a solid-colour left bar; lines outside render a transparent circle placeholder.

### Line highlight
- **Plain click** (no modifier) on any line calls `toggleHighlight(index)`.
- `toggleHighlight` sets `highlightedLine = index`, or clears it to `null` if the same line is clicked again. Only **one line** can be highlighted at a time.
- A highlighted line shows a solid `MARKER_COLOR` right-side bar from `<HighlightSelected visible={true} />`.
- Highlight is independent of the popup — it does **not** open the scope-block popup.

### Line selection (popup trigger)
- **Alt+Click** on any line, or pressing `r` / `R` / `พ` / `ฑ` while a line is focused, calls `toggleLine(index)`.
- `toggleLine` sets `selectedLine = { index }`, or clears it to `null` if the same line is clicked again.
- Selecting a line opens the scope-block popup (driven by `selectedLine`).
- **Escape**, clicking the overlay, or clicking the ✕ button clears `selectedLine` and closes the popup.
- Background scroll is locked (`document.body.style.overflow = "hidden"`) while `selectedLine` is set.
- Click on marker dot to open popup

### Alt key cursor
- `altHeld` state tracks whether the **Alt** key is currently held (via `keydown`/`keyup` on `window`).
- While Alt is held, the cursor changes to `pointer` as a visual hint for Alt+Click.

### Scope-block popup
- Triggered by **Alt+Click** on any line, or by pressing `r` / `R` / `พ` / `ฑ` while a line is focused.
- Clicking the same line again, pressing **Escape**, or clicking the overlay closes the popup.
- Background scroll is locked while the popup is open (see line selection above).
- **Block selection — three cases** based on the clicked line's `colorScope` and subroutine context:
  - **Case A (`colorScope > 0`):** `base = max(0, clickedLine.colorScope)`. Walk backward to the nearest line with `colorScope === base && isOpenMarker` (unless the clicked line itself is the opener); walk forward to the nearest line with `colorScope === base && isCloseMarker` (unless the clicked line itself is the closer). Stop early if any line's `colorScope` drops below `base`.
  - **Case B (`colorScope === 0`, inside a named subroutine or on the ENDSR line):** bound to the BEGSR…ENDSR block of that subroutine. ENDSR detection: `subRoutineName === "" && subRoutineColor !== ""` and the preceding line has a non-empty `subRoutineName`.
  - **Case C (`colorScope === 0`, Main scope):** walk outward while the adjacent line is NOT inside any subroutine (`subRoutineName === "" && subRoutineColor === ""`). Includes higher-DBG lines nested within Main scope.
- **Popup marker highlight:** within the popup a marker bar is shown in `MARKER_COLOR` only on lines whose `colorScope` equals the clicked line's `colorScope`; all other marker bars are transparent.
- **Popup header** shows the DBG level (e.g. `DBG001 or higher`), line count, and subroutine name (or "Main" if none).

### DBG label
Every line prefixes its content with `DBG` + the three-digit zero-padded `colorScope` (e.g. `DBG001`). This label is rendered in a separate `<pre>` to the left of the line text.

### Marker bar
A thin vertical bar (`MARKER_COLOR = "#db2373"`) is rendered to the left of every line whose `marker === true`. Non-marker lines show a transparent bar of the same dimensions to preserve alignment.

### Clear button
Uses `onClick` (single click) to clear all state: `fileText`, `fileName`, `error`, `selectedLine`, and `highlightedLine`.
