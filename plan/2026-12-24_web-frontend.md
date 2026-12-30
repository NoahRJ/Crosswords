# Crosswords Web Frontend — Plan

A static web frontend (GitHub Pages) where people can open and **solve** the puzzles you publish.

## Decision: `.ipuz` is the canonical puzzle format

**Canonical format: `.ipuz`** (the JSON-based open crossword format).

Why:

1. **Better source of truth.** `.ipuz` is plain JSON, so puzzles are readable, hand-editable, and diffable in git. Fixing a clue is a one-line change instead of re-exporting a binary.
2. **Richer metadata.** Supports title, author, date, difficulty, notes, copyright, and more, which the index and solver can surface.
3. **No legacy constraints.** This is a new browser-first site with no need to support older desktop crossword tools, so `.puz`'s binary format and encoding/checksum quirks are pure overhead.
4. **First-class browser support.** `@xwordly/xword-parser` parses `.ipuz` directly, including the embedded solution used by the solver.
5. **Clean maintenance.** A single canonical format avoids duplicate copies (`.puz` + `.ipuz`) drifting out of sync.

Legacy `.puz` / `.jpz` files are not accepted by the site; the build fails if one is placed in `public/puzzles/`.

## Stack and architecture

- **Stack:** Vite + React. Static build → `dist/` → GitHub Pages. No backend needed.
- **Parser:** `@xwordly/xword-parser` v1.1.0.
- **Solver UI:** `@jaredreisinger/react-crossword` v5.2.0 for grid/clue interaction.

```
Crosswords/
├─ public/puzzles/       # canonical .ipuz files, one per published puzzle
├─ src/
│  ├─ App.jsx            # hash router + app shell
│  ├─ pages/
│  │  ├─ PuzzleIndex.jsx # puzzle list: title, author, date/difficulty, thumbnail
│  │  └─ PuzzlePage.jsx  # loads .ipuz and renders the solver
│  ├─ components/        # thumbnail component
│  └─ lib/               # .ipuz fetch + parse + solver data, router, Buffer polyfill
├─ vite.config.js        # relative base + build-time puzzle manifest plugin
└─ .github/workflows/    # GitHub Pages deploy
```

- **Data flow:** at dev/build time a Vite plugin scans `public/puzzles/*.ipuz`, validates and parses each file, and generates the index (title, author, date, difficulty, dimensions, clue counts, thumbnail pattern). At runtime the puzzle page `fetch`es the `.ipuz`, parses it with `@xwordly/xword-parser`, and feeds the solver.
- **Routing:** hash routes (`#/`, `#/puzzle/<file>.ipuz`) so GitHub Pages needs no SPA rewrites.
- **Persistence:** per-puzzle `localStorage` keys preserve progress.

## GitHub Pages

- Vite `base` is relative (`./`), so the same build works at a local root URL and under `/<repo>/`.
- Workflow: on push to `main`, `npm ci && npm run lint && npm run build`, then `actions/upload-pages-artifact` + `actions/deploy-pages`.

## Publishing workflow

1. Create or export the puzzle as `.ipuz`.
2. Drop it in `public/puzzles/`, commit, push.
3. CI builds the index; the new puzzle appears on the site.

## Browser `Buffer` fix for `@xwordly/xword-parser`

The parser's browser build references Node's global `Buffer` as a free variable, so it throws `ReferenceError: Buffer is not defined` in the browser. Its `instanceof Buffer` checks require the global to be the same class used by `Buffer.from()`.

Fix:
- `package.json` — `buffer@^6.0.3` is a direct dependency.
- `src/lib/buffer-polyfill.js` — `import { Buffer } from 'buffer'; window.Buffer = Buffer;`
- `src/main.jsx` — imports the polyfill first, before anything that loads the parser.

Verified in both the browser build and the production Vite bundle.
