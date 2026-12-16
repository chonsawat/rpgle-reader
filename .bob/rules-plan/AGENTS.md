# Project Architecture Rules (Non-Obvious Only)

- `.bobignore` is `*` — plan-phase file exploration requires `execute_command`.
- The project has two parallel implementations of the same utilities: `src/convert.js` (CJS, Node CLI) and `src/utils/rpgle.js` (ES module, browser). Any logic change must be applied to both files manually — there is no shared source.
- All UI state and rendering logic is intentionally co-located in one file (`App.jsx`). There is no plan to split it into smaller components.
- Scope detection is column-positional (fixed columns 6, 7, 25–34 of RPGLE fixed-format source). Any change to detection must preserve byte/rune semantics via `safeSubstrRune`.
- `claude/rpgle-viewer-skill-and-memory.md` captures architectural decisions (e.g. why `popupBase = max(0, clickedScope)` has no −1). Check it before proposing changes to popup or scope rules.
- No routing, no state management library, no backend — the app is entirely client-side file processing.
