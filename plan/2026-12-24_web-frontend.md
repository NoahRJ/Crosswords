# Crosswords Web Frontend — Plan

A static web frontend (GitHub Pages) where people can open and **solve** the puzzles you publish.

## Decision: use `.puz`, not `.ipuz`

**Recommendation: `.puz`** (the Across Lite / ACROSS&DOWN binary format).

Why:
1. **It's your native export.** Both sample puzzles in the repo carry the `ACROSS&DOWN` signature. ACROSS&DOWN exports `.puz` directly, so `.puz` is the zero-friction format in your existing workflow. Choosing `.ipuz` would force a conversion step on every puzzle.
2. **It's the ecosystem standard.** Across Lite, ACROSS&DOWN, XWord and the whole solver world read `.puz`. Far more tooling than `.ipuz`.
3. **The web side handles it fine.** A single type-safe library, `@xwordly/xword-parser`, parses **PUZ, iPUZ, and JPZ** — so the frontend reads `.puz` directly.
4. **Solution is embedded.** `.puz` stores the solution (deflate-compressed), so the solver can auto-check answers — a core feature for a solving site.

The one real downside of `.puz` is that it's binary, so git diffs are unreadable. That's a non-issue here: these are *published artifacts*, not code you diff. (If you later want a git-friendly, hand-editable source of truth, `.ipuz` is the open text format and the same parser reads it too — you can keep `.ipuz` as source and emit `.puz`, but that's an optimization for later, not a starting requirement.)

## What exists on npm (verified against the registry)

Parsers:
- `@xwordly/xword-parser` v1.1.0 — **PUZ + iPUZ + JPZ**, fast, type-safe TS. ← primary candidate
- `puz-parser` v0.3.6, `@confuzzle/puz-crossword` v1.2.3, `puzjs` v1.0.2, `xpuz` v1.2.1 — .puz-only alternatives
- `ipuz` v0.0.0 — .ipuz, low maturity

Web solver components (the grid + clue UI):
- `@jaredreisinger/react-crossword` v5.2.0 — the de-facto React crossword component (many forks: `react-crossword-v2`, `@slikslaks/react-crossword`, `@crosswordxyz/react-crossword` v6.0.0)
- `svelte-crossword` v0.3.4 — Svelte
- `mycrossword` v3.0.2 — React

## Proposed architecture

```
Crosswords/
├─ puzzles/            # one .puz per published puzzle (dropped in by you)
├─ src/
│  ├─ index page       # list of puzzles: title, date, difficulty, thumbnail
│  ├─ puzzle page      # loads a .puz, renders the solver
│  └─ lib/             # .puz fetch + parse + → solver data
├─ public/            # (build output assets)
├─ vite.config.ts     # base path for GitHub Pages
└─ .github/workflows/ # GitHub Pages deploy
```

- **Stack:** Vite + React. Static build → `dist/` → GitHub Pages. No backend needed.
- **Data flow:** at build time, scan `puzzles/*.puz` to generate the index (title, date, dimensions, difficulty, solution for thumbnails). At runtime, the puzzle page `fetch`es the `.puz`, parses it with `@xwordly/xword-parser`, and feeds the solver.
- **Solver UI — decision point:**
  - **Option A (fastest):** use `@jaredreisinger/react-crossword` for the grid/clue interaction. We transform the parsed `.puz` into the component's `Crossword` shape. Proven, responsive, feature-rich.
  - **Option B (most control):** build a custom grid on top of `@xwordly/xword-parser` directly. More work, but full control over look/feel and behavior.
  - **Suggest starting with A** to get a working site, then skin/extend it.

## GitHub Pages
- Vite `base` set to the repo name.
- Workflow: on push to `main`, `npm ci && npm run build`, then `actions/deploy-pages` + `actions/upload-pages-artifact`.

## Publishing workflow (the happy path you'll repeat)
1. Finish a puzzle in ACROSS&DOWN → export `.puz`.
2. Drop it in `puzzles/`, commit, push.
3. CI builds the index; the new puzzle appears on the site.

## Next steps (ordered)
1. **Confirm format = `.puz`** and the solver approach (Option A vs B).
2. Scaffold Vite + React app; wire `@xwordly/xword-parser` to load `puzzles/test_puzzle.puz` and render a solvable grid.
3. Build the index page (auto-generated from `puzzles/`).
4. Add GitHub Pages deploy workflow; verify the live site.
5. Iterate on solver UX (check answers, timer, reveal, difficulty) and styling.

## Done: browser `Buffer` fix for `@xwordly/xword-parser`

The parser's browser build (`dist/xword-parser.browser.min.js`) uses Node's global `Buffer` as a **free variable** (0 imports of `buffer` anywhere in its dist), so it throws `ReferenceError: Buffer is not defined` in the browser. Its `instanceof Buffer` checks require the global to be the *same class* used by `Buffer.from()`.

Fix (2 files):
- `package.json` — added `buffer@^6.0.3` as a **direct** dependency (was only transitive).
- `src/lib/buffer-polyfill.js` (new) — `import { Buffer } from 'buffer'; window.Buffer = Buffer;`
- `src/main.jsx` — imports the polyfill **first**, before anything that loads the parser. (The parser only touches `Buffer` inside `parse()` calls, so import order is belt-and-suspenders, but the global must exist before any parse.)

Verified:
1. **Browser build in a browser-like env** (Node with real `Buffer` deleted, polyfill installed as the global): parses `public/puzzles/test_puzzle.puz` → 9x9, 16A/10D, `instanceof` check true.
2. **Production build** (`vite build`): single bundle contains the inlined polyfill and `window.Buffer=r`; the parser's free `Buffer` resolves to that same inlined class.
3. **Dev pre-bundling** (Vite 8 / rolldown): the prebundled `buffer.js` exposes only a `default` export, but Vite's CJS interop rewrites our `import { Buffer } from 'buffer'` into `default["Buffer"]` in the transformed source — confirmed that path resolves the class, and the prebundled parser then parses the PUZ correctly.

No parser source changes, no `vite.config.js` changes, no `define` hacks needed.

## Open questions for you
- Which puzzle-creation tool is the real source (ACROSS&DOWN, per the samples)? Any that only export `.ipuz`?
- React is fine for the stack, or do you prefer Svelte/vanilla?
- Do you want a timer / difficulty / "solved" stats, or keep it minimal at first?
