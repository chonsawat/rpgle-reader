# Outline Panel Rewrite — Program Flow Tree

## Overview

The **Outline panel** (top-right, controlled by `showOutline`) currently renders a flat list of subroutine names sourced from `subroutineIndex` (every `BEGSR` line). This is redundant with the **Call Hierarchy panel** (top-left).

The goal is to transform the Outline panel into a **program flow tree rooted at Main scope**: top-level nodes are every `EXSR` call found in Main scope (lines where `subRoutineName === ""`), and each node's children are the `EXSR` calls made by the called subroutine — forming a true call tree that shows how execution flows out of Main.

The Call Hierarchy panel (top-left) is **unchanged**.

---

## Sub-Tasks

---

### Sub-Task 1 — Build a `mainFlow` memo

**Intent**
Compute the data needed for the new panel: an ordered list of EXSR calls made directly from Main scope, each carrying the line index of the EXSR call site and the list of callees that the target subroutine itself calls.

**Expected Outcomes**
- A new `useMemo` named `mainFlow` exists alongside `callMap`.
- Each entry has: `{ lineIndex, calleeName, children: string[] }` where:
  - `lineIndex` = index of the EXSR line in `lineInfo` (the call site in Main).
  - `calleeName` = the subroutine name being called (Factor2 from columns 36–45).
  - `children` = `callMap[calleeName] ?? []` — the list of subroutines that callee itself calls.
- Duplicate callee names from Main are preserved in order (same EXSR may appear multiple times).

**Todo List**
- [ ] In `App()`, after the `callMap` memo, add a new `useMemo` for `mainFlow`.
- [ ] Filter `lineInfo` for lines where `subRoutineName === ""` and `operator` starts with `EXSR`.
- [ ] For each such line, extract the callee name via `safeSubstrRune(info.text, 35, 10).trim()`.
- [ ] Map each match to `{ lineIndex: i, calleeName, children: callMap[calleeName] ?? [] }`.

**Relevant Context**
- `callMap` memo: [`src/App.jsx`](src/App.jsx:273) — already maps SR name → list of callees.
- `safeSubstrRune` from [`src/utils/rpgle.js`](src/utils/rpgle.js) for safe column extraction.
- Lines in Main scope have `subRoutineName === ""`.

**Status:** `[ ] pending`

---

### Sub-Task 2 — Replace Outline panel JSX with the new call tree

**Intent**
Swap the existing flat `subroutineIndex.map(...)` list in the Outline panel for a tree rendered from `mainFlow`. Top-level nodes show the EXSR call site; child nodes show the callees of that subroutine.

**Expected Outcomes**
- Outline panel header still shows `fileName`.
- Each top-level node displays `calleeName` (the subroutine being called from Main).
- Clicking a top-level node scrolls to `lineIndex` (the EXSR call site in Main) and calls `toggleHighlight(lineIndex)`.
- Each child node is indented (like the existing `↳ callee` style in the Call Hierarchy panel) and displays the callee name.
- Clicking a child node scrolls to the BEGSR of that callee subroutine (look up via `subroutineIndex`) and calls `toggleHighlight`.
- If `mainFlow` is empty, show "No EXSR calls in Main scope".
- The `showOutline` toggle button label can optionally be renamed to "Flow" (or stay as "Outline") — keep as "Outline" for minimal change.

**Todo List**
- [ ] Remove the `subroutineIndex.map(...)` block inside the Outline panel JSX.
- [ ] Replace with `mainFlow.map(({ lineIndex, calleeName, children }) => ...)`.
- [ ] Top-level button: label = `calleeName`, onClick scrolls to `lineIndex` and highlights it.
- [ ] Under each top-level button, render `children.map(callee => ...)` as indented buttons with `↳ callee` label matching the existing child style from the Call Hierarchy panel.
- [ ] Child button onClick: look up callee in `subroutineIndex`, scroll to its `lineIndex`, highlight it.
- [ ] Update the empty-state message to "No EXSR calls in Main scope".

**Relevant Context**
- Current Outline panel JSX: [`src/App.jsx`](src/App.jsx:591).
- Child button style already defined: `{ ...styles.outlineItem, paddingLeft: "1.5rem", color: "#57606a", fontSize: "0.8rem" }` — reuse from Call Hierarchy panel at [`src/App.jsx`](src/App.jsx:678).
- `subroutineIndex` is already in scope for the lookup of child BEGSR lines.

**Status:** `[ ] pending`

---

### Sub-Task 3 — Validation

**Intent**
Confirm the visual result is correct and there are no lint errors.

**Expected Outcomes**
- `npm run lint` passes with no new errors.
- Outline panel (top-right) renders a tree rooted at Main's EXSR calls.
- Call Hierarchy panel (top-left) is visually and functionally unchanged.
- Clicking top-level nodes navigates to EXSR call sites; clicking child nodes navigates to BEGSR lines.

**Todo List**
- [ ] Run `npm run lint` and fix any issues.
- [ ] Manually verify with a sample RPGLE file that has nested EXSR calls.

**Status:** `[ ] pending`
