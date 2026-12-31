# Crosswords

A static [GitHub Pages](https://pages.github.com/) site for publishing and solving crosswords in the browser. Puzzle files are stored as `.ipuz` (JSON), parsed in the browser with [`@xwordly/xword-parser`](https://www.npmjs.com/package/@xwordly/xword-parser), and rendered with [`@jaredreisinger/react-crossword`](https://www.npmjs.com/package/@jaredreisinger/react-crossword).

## Puzzle format: `.ipuz` is canonical

`.ipuz` is the single source of truth for puzzles on this site:

- Plain JSON, so puzzles are human-readable, reviewable, and diffable in git.
- Richer metadata than `.puz` (title, author, date, difficulty, notes, and more).
- No binary encoding, checksum, or fixed-width header quirks.
- The site reads `.ipuz` directly — no conversion step is required.

Legacy `.puz` / `.jpz` files are not supported by the site; the build fails if one is placed in `public/puzzles/`.

## Features

- Puzzle index auto-generated at build time from `public/puzzles/` (title, author, size, clue count, difficulty/date when available, and a grid thumbnail).
- Solver page with grid, across/down clues, timer, clear, reveal-solution, and print controls.
- **Print** produces a clean, fillable blank grid with numbered squares, followed by all across clues and then all down clues stacked vertically.
- **Check** button and **Auto-check** option mark correct squares green and incorrect squares red; **Tab** / **Shift+Tab** step through clues in order.
- Progress is saved per puzzle in `localStorage`, so refreshing keeps your place.
- Hash-based routing, so the build works as static files under any path (including GitHub Pages project sites).
- Automatic deployment to GitHub Pages on pushes to `main`.

## Local development

Requires Node.js 20.19+ (or 22.12+).

```sh
npm install
npm run dev      # start the dev server
npm run build    # production build in dist/
npm run preview  # preview the production build
npm run lint     # run oxlint
```

## Publishing a puzzle

1. Create or export the puzzle as `.ipuz`.
2. Drop the file in `public/puzzles/`.
3. Commit and push to `main`.

The build scans `public/puzzles/`, parses each `.ipuz` file to gather its metadata, and publishes both the file and the updated index. If a file is malformed, the build fails with the filename so you can fix it before publishing.

## Deploying to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds the site and publishes `dist/` using `actions/deploy-pages`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

`vite.config.js` uses a relative `base` (`./`), so the same build works at `https://<user>.github.io/<repo>/` as well as at a local root URL.

## Notes on the parser's browser build

`@xwordly/xword-parser`'s browser build references Node's global `Buffer`. `src/lib/buffer-polyfill.js` exposes the `buffer` package's `Buffer` globally, and `src/main.jsx` imports it before anything that loads the parser.
