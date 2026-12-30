import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@xwordly/xword-parser';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUZZLES_DIR = path.resolve(__dirname, 'public/puzzles');
const CANONICAL_EXTENSION = '.ipuz';
const REJECTED_EXTENSIONS = new Set(['.puz', '.jpz']);
const VIRTUAL_MODULE_ID = 'virtual:puzzles';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;

function cleanText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function readIpuzDifficulty(file) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return cleanText(raw.difficulty);
  } catch {
    return '';
  }
}

/**
 * Scan public/puzzles and build the index shown on the home page.
 *
 * `.ipuz` is the canonical puzzle format for this site. Parsing happens at
 * build/dev time so malformed puzzles fail loudly instead of silently
 * disappearing from the site.
 */
function buildPuzzleManifest() {
  if (!fs.existsSync(PUZZLES_DIR)) return [];

  const allFiles = fs
    .readdirSync(PUZZLES_DIR)
    .filter((file) => !file.startsWith('.'))
    .sort((a, b) => a.localeCompare(b));

  const rejected = allFiles.filter((file) =>
    REJECTED_EXTENSIONS.has(path.extname(file).toLowerCase()),
  );
  if (rejected.length > 0) {
    throw new Error(
      `Unsupported puzzle format(s) in public/puzzles: ${rejected.join(', ')}. ` +
        'Convert them to .ipuz — .ipuz is the canonical format for this site.',
    );
  }

  const files = allFiles.filter(
    (file) => path.extname(file).toLowerCase() === CANONICAL_EXTENSION,
  );

  const entries = files.map((file) => {
    const fullPath = path.join(PUZZLES_DIR, file);
    const contents = fs.readFileSync(fullPath);

    let puzzle;
    try {
      puzzle = parse(contents, { filename: file });
    } catch (error) {
      throw new Error(`Failed to parse puzzle "${file}": ${error.message}`);
    }

    const fallbackTitle = file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

    return {
      file,
      title: cleanText(puzzle.title) || fallbackTitle,
      author: cleanText(puzzle.author),
      copyright: cleanText(puzzle.copyright),
      date: cleanText(puzzle.date),
      difficulty: readIpuzDifficulty(fullPath),
      width: puzzle.grid.width,
      height: puzzle.grid.height,
      acrossCount: puzzle.clues.across.length,
      downCount: puzzle.clues.down.length,
      // Black/white cell layout for rendering the thumbnail on the index.
      pattern: puzzle.grid.cells.map((row) =>
        row.map((cell) => (cell.isBlack ? '#' : '.')).join(''),
      ),
    };
  });

  return entries.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.title.localeCompare(b.title) ||
      a.file.localeCompare(b.file),
  );
}

function puzzlesPlugin() {
  return {
    name: 'crossword-puzzles-manifest',
    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) return RESOLVED_VIRTUAL_MODULE_ID;
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) return;
      return `export default ${JSON.stringify(buildPuzzleManifest())};`;
    },
    configureServer(server) {
      const handleChange = (file) => {
        if (!file.startsWith(PUZZLES_DIR)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_MODULE_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', handleChange);
      server.watcher.on('change', handleChange);
      server.watcher.on('unlink', handleChange);
    },
  };
}

// Relative base works both at the root during local dev/preview and under the
// /Crosswords/ sub-path used by GitHub Pages project sites.
export default defineConfig({
  base: './',
  plugins: [react(), puzzlesPlugin()],
});
