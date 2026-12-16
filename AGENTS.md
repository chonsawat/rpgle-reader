# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Critical: .bobignore blocks all native file tools

`.bobignore` contains `*` — Bob's `read_file`, `write_file`, `apply_diff`, etc. are ALL blocked.
Use `execute_command` with PowerShell for every file operation (read, write, search).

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

- `src/App.jsx` — single component, all logic and UI; inline `styles` object (no CSS modules/Tailwind)
- `src/utils/rpgle.js` — ES module with `safeSubstrRune`, `unique`, `pad3`
- `src/convert.js` — standalone CJS Node script (`require`); **not part of the Vite bundle** despite sitting in `src/`
- `claude/rpgle-viewer-skill-and-memory.md` — hand-maintained session memory with full parsing rules; read this before changing scope logic

## Non-obvious patterns

- **Always use `safeSubstrRune(s, start, length)` from `src/utils/rpgle.js`** for column-based RPGLE parsing — it converts the string to `Array.from(s)` (Go `[]rune` semantics) before slicing. Never use `s.slice()` or `s.substring()` directly.
- RPGLE operator is extracted from fixed column 25, length 10: `safeSubstrRune(text, 25, 10).trim()`. Column 7 (`safeSubstrRune(text, 6, 1) === "*"`) marks a comment line to skip.
- Scope +1 keywords (prefix match): `IF`, `DO`, `FOR` (3 chars), `MONITOR` (7), `SELECT` (6). Scope −1: `END*` except `ENDSR` / `ENDCS`. Marker-only (no scope change): `ELSE`, `WHEN`, `OTHER`.
- Background colour formula: `rgba(255 - ((scope%17)+1)*15, same, 250 - floor(scope/17)*50, 0.6)`.
- Clear button uses `onDoubleClick`, not `onClick` (intentional — prevents accidental clearing).
- `src/convert.js` uses `require` and cannot be imported from JSX; functions are duplicated in `src/utils/rpgle.js` for browser use.

## Code style

- Mix of `var` and `const` (match the surrounding block).
- All component styles are defined in a single `const styles = { ... }` object at the bottom of `App.jsx`.
- JSDoc comments in Thai (project convention — do not translate them).
