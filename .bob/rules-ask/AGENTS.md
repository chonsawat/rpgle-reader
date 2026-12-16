# Project Documentation Context (Non-Obvious Only)

- `.bobignore` is `*` — even read-only file tools are blocked. Use `execute_command` to read files.
- `claude/rpgle-viewer-skill-and-memory.md` is a hand-maintained session memory doc, not generated. It contains the canonical description of scope-detection rules, popup behaviour, and design decisions — more reliable than reading the code for intent.
- `src/convert.js` looks like app source but is actually a standalone CJS Node.js script for offline processing; it is not bundled by Vite.
- JSDoc comments in `src/utils/rpgle.js` and `src/convert.js` are written in Thai (project language for internal docs).
- There is no test suite — questions about testing behaviour must be answered by reading `App.jsx` directly.
