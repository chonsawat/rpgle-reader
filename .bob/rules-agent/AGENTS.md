# Project Coding Rules (Non-Obvious Only)

- `.bobignore` is `*` — use `execute_command` with PowerShell for ALL file reads/writes/searches. Native file tools (`read_file`, `apply_diff`, etc.) will be denied.
- Use `safeSubstrRune(s, start, len)` from `src/utils/rpgle.js` for any RPGLE column slicing — it handles multi-byte chars via `Array.from()`. Never use `.slice()` on raw strings.
- `src/convert.js` uses `require()` and is a standalone Node script — do not import it from JSX or ES module code. The shared utilities live in `src/utils/rpgle.js`.
- All styles live in the `styles` object at the bottom of `App.jsx`. Add new styles there; never introduce CSS files or CSS modules.
- JSDoc comments are in Thai by project convention — leave them as-is.
- Read `claude/rpgle-viewer-skill-and-memory.md` before touching scope detection, popup logic, or colour formulas — it documents exact rules and past decisions.
