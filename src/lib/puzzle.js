import { parse } from '@xwordly/xword-parser';

/**
 * Fetch a canonical `.ipuz` puzzle file and parse it into the
 * xword-parser unified `Puzzle` shape.
 */
export async function loadPuzzle(url, filename) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch puzzle (${res.status})`);
  const buf = await res.arrayBuffer();
  return parse(buf, filename ? { filename } : undefined);
}

/**
 * Convert a unified `Puzzle` into the data shape expected by
 * `@jaredreisinger/react-crossword`:
 *
 *   { across: { n: { clue, answer, row, col } }, down: { ... } }
 *
 * The parser's unified `Clue` carries only `{ number, text }`, so we derive
 * each entry's start position from the numbered grid cell and reconstruct the
 * answer by walking the solution grid from that cell in the entry's direction.
 */
export function toCrosswordData(puzzle) {
  const { grid, clues } = puzzle;

  // Map each clue number to its grid cell (the entry's start position). The
  // first matching cell in scan order is the entry's start for both directions.
  const numberToPos = new Map();
  for (let row = 0; row < grid.height; row++) {
    for (let col = 0; col < grid.width; col++) {
      const cell = grid.cells[row]?.[col];
      if (cell && cell.number != null && !numberToPos.has(cell.number)) {
        numberToPos.set(cell.number, { row, col });
      }
    }
  }

  // Reconstruct an entry's answer by walking the solution grid from its start.
  function answer(number, direction) {
    const pos = numberToPos.get(number);
    if (!pos) return '';
    let { row, col } = pos;
    let out = '';
    while (row >= 0 && row < grid.height && col >= 0 && col < grid.width) {
      const cell = grid.cells[row]?.[col];
      if (!cell || cell.isBlack) break;
      out += cell.solution || '';
      if (direction === 'across') col += 1;
      else row += 1;
    }
    return out.toUpperCase();
  }

  const data = { across: {}, down: {} };

  for (const clue of clues.across ?? []) {
    const pos = numberToPos.get(clue.number);
    const answerText = answer(clue.number, 'across');
    if (!pos || !answerText) continue;
    data.across[clue.number] = {
      clue: clue.text.trim() || '(no clue)',
      answer: answerText,
      row: pos.row,
      col: pos.col,
    };
  }

  for (const clue of clues.down ?? []) {
    const pos = numberToPos.get(clue.number);
    const answerText = answer(clue.number, 'down');
    if (!pos || !answerText) continue;
    data.down[clue.number] = {
      clue: clue.text.trim() || '(no clue)',
      answer: answerText,
      row: pos.row,
      col: pos.col,
    };
  }

  return data;
}
