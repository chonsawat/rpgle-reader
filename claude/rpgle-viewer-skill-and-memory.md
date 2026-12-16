# RPGLE Scope Viewer — Skill & Memory

Paste this file at the start of the next prompt (or attach it) so the model continues
from the current state instead of re-deriving it.

---

## 1. Skill: how to work on this project

**Project:** a single-file React component (`App.jsx`, inline `styles` object, no CSS files)
that uploads an RPGLE source file, shows every line with a coloured `DBGxxx` scope badge,
and opens a popup when a line is clicked.

**Workflow rules**
1. The user re-uploads the latest `App.jsx` (as `.txt`) with almost every request and often
   edits it by hand. **Always start from the newest upload, never from your own earlier
   copy**, or their manual changes are lost.
2. Copy the upload to the working directory, apply small targeted edits (a short Python
   script with `assert s.count(old) == 1` before each replace works well), then deliver the
   full updated file with `SendUserFile` (`display: "attach"`).
3. Keep the reply short: what changed, anything ambiguous you assumed, one real caveat.
4. When a request is ambiguous, pick the most reasonable reading, say which one you took in
   one line, and offer the alternative. Do not stop to ask.
5. Match the existing code style (inline styles, `var`/`const` mix, Prettier-like formatting).
6. No build tooling is available in the sandbox (no network / installs), so changes are not
   run. Check brace balance and grep for the edited identifiers, and say "I haven't run it".
7. Do not touch the scope-detection rules unless asked. Flag suspected bugs instead.

---

## 2. Memory: current state of `App.jsx`

### Parsing (shared by main view and popup, computed once in `lineInfo`)
- Each line is uppercased. A line is parsed only if `text.length > 25` and column 7
  (`safeSubstrRune(text, 6, 1)`) is not `*` (comment).
- `operator = safeSubstrRune(text, 25, 10).trim()`.
- **Scope +1** (also sets `marker = true`): operator starts with `IF`, `DO`, `FOR` (3 chars),
  `MONITOR` (7), `SELECT` (6).
- **Marker only, no scope change:** starts with `ELSE`, `WHEN`, `OTHER`.
- **Scope −1** (also `marker = true`): starts with `END` but not `ENDSR` / `ENDCS`;
  that line is displayed at `scope + 1` (the scope it closes).
- Per-line result: `{ text, colorScope, backgroundColor, marker }`.
- Background: `colorScope === 0` → none, otherwise
  `rgba(c, c, shift, 0.6)` with `c = 255 - ((scope % 17) + 1) * 15` and
  `shift = 250 - floor(scope / 17) * 50`.

### Main view
- Each line is a flex row: **marker circle** → `DBG###` badge (`pre`, coloured, radius 6px) →
  line text (`pre`, coloured, `flex: 1`). Text wraps (`pre-wrap`) here.
- Marker circle: 10px, `border-radius: 50%`, colour `MARKER_COLOR = "#db2373"`
  (user-chosen), `transparent` placeholder on unmarked lines so the badges stay aligned.
- Marked lines render **bold** (badge and text).
- Clicking a line toggles the popup (click the same line again to close). Selected line has a
  `1px solid #0070f3` outline. State: `selectedLine = { index } | null`.

### Popup
- Fixed **1200px × 800px**, `maxWidth/maxHeight: 95vw/95vh`; overlay click, ✕ button and Esc close it.
- Font and colour copied from `styles.container` (system-ui, `#333`); content padding
  `2rem 1rem`; code text stays Courier New 0.95rem.
- **Lines shown:** the contiguous block around the clicked line whose `colorScope >=
  popupBase`, where `popupBase = max(0, clickedScope)`. The user removed the earlier
  "−1" on purpose, so the popup shows the clicked scope or higher, not one level up.
- Header: `DBG### or higher · N line(s)` (no line numbers anywhere in the popup).
- Rows: flex, `alignItems: "stretch"`, `width: max-content; minWidth: 100%` so long lines
  scroll **horizontally with no wrapping** (`white-space: pre`). The badge and text
  backgrounds fill the full row height. The clicked row has a `1.5px solid #0070f3` outline.
- **Marker circle in the popup is shown only on lines whose scope equals the clicked line's
  scope** (`line.marker && line.colorScope === currentScope`); deeper nested lines get an
  invisible placeholder. Bold still applies to every marked line.

### Known stale items / open points
- Comments above the popup logic still mention "clicked scope − 1" and the marker
  comment in `lineInfo` still says "cursor bar" — cosmetic only.
- The earlier `FOR` bug (2-char substring compared to `"FOR"`) was fixed by the user (now 3 chars).
- `ENDSR` / `ENDCS` get no marker and no scope change. Offered to the user; not requested.
- The "marker only at current scope" rule applies to the circle, not to bold — ask the user
  if bold should follow the same rule.

---

## 3. User preferences observed
- Short, to-the-point replies; wants the full updated file each time.
- Iterates in small visual tweaks (sizes, colours, fonts, outlines) and edits the file
  between turns, so every request should be applied to their newest upload.
- Wrote requests tersely and sometimes ambiguously ("where the scope for popup" = asking
  where in the code it lives). Answer with line references when asked "where".
