# Missing Features Plan

## Overview

Fix two missing/incorrect behaviours identified by comparing `AGENTS.md` against `src/App.jsx`:

- **#3** — Scope-0 popup block selection must be constrained to the subroutine of the clicked line.
- **#4** — The Clear button must also reset `fileName` (and `error`) so the filename badge disappears.

Scope is strictly limited to these two changes. No other logic, styling, or refactoring is touched.

---

## Sub-Task 1 — Fix #4: Clear button resets `fileName`

**Status:** [ ] pending

### Intent
When the user clicks Clear, the file name badge (📄 ...) currently remains visible because only `fileText` and `selectedLine` are reset. The spec requires `fileName` and `error` to be cleared too.

### Expected Outcomes
- After clicking Clear, the filename badge disappears.
- After clicking Clear, any previously shown error box disappears.
- The file input remains ready to accept a new upload.

### Todo List
1. In `src/App.jsx`, locate the Clear button's `onClick` handler (around line 217).
2. Add `setFileName("")` and `setError("")` calls alongside the existing `setFileText("")` and `setSelectedLine(null)`.

### Relevant Context
- File: `src/App.jsx` lines 216–224
- State setters involved: `setFileText`, `setFileName`, `setError`, `setSelectedLine`

---

## Sub-Task 2 — Fix #3: Scope-0 popup constrains to subroutine

**Status:** [ ] pending

### Intent
When a clicked line has `colorScope === 0` AND sits inside a subroutine (i.e. `subRoutineName !== ""`), the current walk-outward logic expands to the entire file (all lines have `colorScope >= 0`).  
The spec states: "if DBG was colorScope level 0, scope while popup under subroutine which selected line" — meaning the block should be limited to the lines that belong to the same subroutine. "if there no subroutine selected for level 0" then filter only with Main scope for popup.

A subroutine's lines run from the BEGSR line to the matching ENDSR line. The correct boundary is: when `colorScope === 0` and the clicked line is inside a named subroutine, constrain the popup block to lines whose `subRoutineName` equals the clicked line's `subRoutineName` (including the BEGSR and ENDSR boundary lines).

### Expected Outcomes
- Clicking a scope-0 line **outside** any subroutine → popup shows the filter with Main scope (unchanged behaviour).
- Clicking a scope-0 line **inside** a subroutine → popup shows only the lines from BEGSR through ENDSR of that subroutine.
- Scope > 0 lines → unchanged behaviour (walk-outward by colorScope).

### Todo List
1. In `src/App.jsx`, locate the `popupLines` block-selection logic (lines 96–114).
2. After computing `base`, replace the single walk with a three-way branch:

   **Case A — `base > 0` (scope > 0 line):** keep the existing colorScope walk unchanged.

   **Case B — `base === 0` AND `subRoutineName !== ""` (scope-0 line inside a subroutine):**
   - Set `srTarget = lineInfo[selectedLine.index].subRoutineName`.
   - Walk backward from clicked index while `lineInfo[start - 1].subRoutineName === srTarget`; stop at BEGSR (which also carries the name).
   - Walk forward from clicked index while `lineInfo[end + 1].subRoutineName === srTarget` OR (`lineInfo[end + 1].subRoutineColor !== ""` AND `lineInfo[end].subRoutineName === srTarget`); stop after the ENDSR line (ENDSR has `subRoutineName === ""` but `subRoutineColor !== ""`).
   - Use those indices as `start` and `end`.

   **Case C — `base === 0` AND `subRoutineName === ""` (scope-0 Main line):**
   - Walk backward/forward while `lineInfo[i].colorScope === 0 && lineInfo[i].subRoutineName === "" && lineInfo[i].subRoutineColor === ""`.
   - This keeps only "Main" scope lines (excludes lines inside any subroutine).

3. Keep `popupBase` and `popupColorScope` unchanged so the header DBG label and marker highlights still work correctly.

### Relevant Context
- File: `src/App.jsx` lines 96–114
- `lineInfo` fields relevant here: `colorScope`, `subRoutineName`, `subRoutineColor`
- **BEGSR line**: `subRoutineName` is set before the `return`, so the BEGSR line itself carries `subRoutineName !== ""`.
- **ENDSR line**: `subRoutineName` is cleared before the `return`, so ENDSR has `subRoutineName === ""` but `subRoutineColor !== ""` (it received `lineSubRoutineColor = subRoutineColor || subRoutineEndColor` before the name was cleared).
- **Main lines**: `subRoutineName === ""` AND `subRoutineColor === ""`.

---

## Implementation Notes

- Implement Sub-Task 1 first (trivial, isolated change).
- Implement Sub-Task 2 second (logic change to block-selection).
- Run `npm run lint` after both changes to confirm no new warnings.
- No test framework is configured; validate visually using `npm run dev`.
