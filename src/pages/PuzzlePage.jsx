import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crossword } from '@jaredreisinger/react-crossword';
import { loadPuzzle, toCrosswordData } from '../lib/puzzle.js';
import PrintablePuzzle from '../components/PrintablePuzzle.jsx';

const CROSSWORD_THEME = {
  allowNonSquare: true,
  columnBreakpoint: '820px',
  gridBackground: '#1c1917',
  cellBackground: '#ffffff',
  cellBorder: '#1c1917',
  textColor: '#1c1917',
  numberColor: '#78716c',
  focusBackground: '#fde68a',
  highlightBackground: '#fef3c7',
};

// Keep in sync with CROSSWORD_THEME.highlightBackground (styled-components
// renders computed colors as rgb()).
const HIGHLIGHT_BACKGROUND_RGB = 'rgb(254, 243, 199)';

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function cellKey(row, col) {
  return `${row},${col}`;
}

/**
 * Build a map of every playable cell ("row,col") -> its solution letter from
 * the converted crossword data.
 */
function buildSolutionMap(data) {
  const solution = new Map();
  for (const direction of ['across', 'down']) {
    for (const clue of Object.values(data[direction])) {
      const across = direction === 'across';
      for (let i = 0; i < clue.answer.length; i++) {
        const row = clue.row + (across ? 0 : i);
        const col = clue.col + (across ? i : 0);
        solution.set(cellKey(row, col), clue.answer[i]);
      }
    }
  }
  return solution;
}

function sortSolutionCells(solutionMap) {
  return [...solutionMap.entries()]
    .map(([key, solution]) => {
      const [row, col] = key.split(',').map(Number);
      return { key, row, col, solution };
    })
    .sort((a, b) => a.row - b.row || a.col - b.col);
}

function loadSavedGuesses(storageKey) {
  const guesses = new Map();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return guesses;
    const parsed = JSON.parse(raw);
    for (const [key, value] of Object.entries(parsed?.guesses ?? {})) {
      if (typeof value !== 'string' || !value) continue;
      const [row, col] = key.split('_').map(Number);
      if (Number.isInteger(row) && Number.isInteger(col)) {
        guesses.set(cellKey(row, col), value.toUpperCase());
      }
    }
  } catch {
    // Ignore corrupt or unavailable localStorage and start with an empty grid.
  }
  return guesses;
}

function evaluateGuesses(cells, guesses) {
  const marks = new Map();
  let correct = 0;
  let wrong = 0;
  let empty = 0;

  for (const cell of cells) {
    const guess = guesses.get(cell.key);
    if (!guess) {
      empty += 1;
    } else if (guess === cell.solution) {
      correct += 1;
      marks.set(cell.key, 'correct');
    } else {
      wrong += 1;
      marks.set(cell.key, 'wrong');
    }
  }

  return { marks, correct, wrong, empty };
}

function describeCheck({ correct, wrong, empty }) {
  const filled = correct + wrong;
  if (filled === 0) {
    return { text: 'No squares filled in yet.', tone: 'info' };
  }
  if (wrong === 0 && empty === 0) {
    return { text: `All ${correct} squares are correct!`, tone: 'success' };
  }
  if (wrong === 0) {
    return {
      text: `All ${correct} filled square${correct === 1 ? ' is' : 's are'} correct; ${empty} still empty.`,
      tone: 'success',
    };
  }
  return {
    text: `${wrong} incorrect square${wrong === 1 ? '' : 's'} marked in red (${correct} correct, ${empty} empty).`,
    tone: 'error',
  };
}

export default function PuzzlePage({ puzzle: entry }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [solutionCells, setSolutionCells] = useState([]);
  const [checkedCells, setCheckedCells] = useState(() => new Map());
  const [checkResult, setCheckResult] = useState(null);
  const [autoCheck, setAutoCheck] = useState(false);
  const [selectedClue, setSelectedClue] = useState(null);

  const crosswordRef = useRef(null);
  const solverRef = useRef(null);
  const guessesRef = useRef(new Map());
  const solutionRef = useRef(new Map());
  const solutionCellsRef = useRef([]);

  const storageKey = `crosswords:${entry.file}`;
  const puzzleUrl = `${import.meta.env.BASE_URL}puzzles/${encodeURIComponent(entry.file)}`;

  useEffect(() => {
    let alive = true;

    loadPuzzle(puzzleUrl, entry.file)
      .then((puzzle) => {
        if (!alive) return;
        const crosswordData = toCrosswordData(puzzle);
        const solutionMap = buildSolutionMap(crosswordData);
        const cells = sortSolutionCells(solutionMap);

        guessesRef.current = loadSavedGuesses(storageKey);
        solutionRef.current = solutionMap;
        solutionCellsRef.current = cells;

        setSolutionCells(cells);
        setData(crosswordData);
        setTimerRunning(true);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });

    return () => {
      alive = false;
    };
  }, [puzzleUrl, entry.file, storageKey]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Apply check highlights to the SVG cell groups rendered by react-crossword.
  // The library renders used cells in row-major order, matching solutionCells.
  useEffect(() => {
    const container = solverRef.current;
    if (!container || solutionCells.length === 0) return;

    const groups = container.querySelectorAll('.grid svg > g');
    solutionCells.forEach((cell, index) => {
      const group = groups[index];
      if (!group) return;
      const status = checkedCells.get(cell.key);
      group.classList.toggle('cell-check-correct', status === 'correct');
      group.classList.toggle('cell-check-wrong', status === 'wrong');
    });
  }, [checkedCells, solutionCells, data]);

  const orderedClues = useMemo(() => {
    if (!data) return [];
    const list = (direction) =>
      Object.keys(data[direction])
        .sort((a, b) => Number(a) - Number(b))
        .map((number) => ({ direction, number }));
    return [...list('across'), ...list('down')];
  }, [data]);

  const handleCellChange = useCallback(
    (row, col, char) => {
      const key = cellKey(row, col);
      const value = (char || '').toUpperCase();
      if (value) guessesRef.current.set(key, value);
      else guessesRef.current.delete(key);

      setSolved(false);
      setRevealed(false);
      setTimerRunning(true);

      if (autoCheck) {
        const result = evaluateGuesses(solutionCellsRef.current, guessesRef.current);
        setCheckedCells(result.marks);
        setCheckResult({
          correct: result.correct,
          wrong: result.wrong,
          empty: result.empty,
        });
      } else {
        setCheckedCells((previous) => {
          if (!previous.has(key)) return previous;
          const next = new Map(previous);
          next.delete(key);
          return next;
        });
        setCheckResult(null);
      }
    },
    [autoCheck],
  );

  const handleClueSelected = useCallback((direction, number) => {
    setSelectedClue({ direction, number: String(number) });
  }, []);

  // Intercept Tab so it advances through every clue in order (across, then
  // down, wrapping around) instead of react-crossword's default direction flip.
  const handleSolverKeyDownCapture = useCallback(
    (event) => {
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      const container = solverRef.current;
      if (!container || orderedClues.length === 0) return;

      const clueElements = container.querySelectorAll('.clues .clue');
      let current = selectedClue ?? orderedClues[0];

      for (const element of clueElements) {
        if (window.getComputedStyle(element).backgroundColor === HIGHLIGHT_BACKGROUND_RGB) {
          const label = element.getAttribute('aria-label') || '';
          const match = label.match(/^clue-(.+)-(across|down)$/);
          if (match) {
            current = { number: match[1], direction: match[2] };
            break;
          }
        }
      }

      const currentIndex = orderedClues.findIndex(
        (clue) =>
          clue.direction === current.direction && clue.number === current.number,
      );
      const step = event.shiftKey ? -1 : 1;
      const nextIndex =
        currentIndex === -1
          ? event.shiftKey
            ? orderedClues.length - 1
            : 0
          : (currentIndex + step + orderedClues.length) % orderedClues.length;
      const next = orderedClues[nextIndex];
      const target = Array.from(clueElements).find(
        (element) =>
          element.getAttribute('aria-label') ===
          `clue-${next.number}-${next.direction}`,
      );
      target?.click();
    },
    [orderedClues, selectedClue],
  );

  const handleCrosswordComplete = useCallback((correct) => {
    if (correct) {
      setSolved(true);
      setTimerRunning(false);
    }
  }, []);

  const handleCheck = () => {
    const result = evaluateGuesses(solutionCellsRef.current, guessesRef.current);
    setCheckedCells(result.marks);
    setCheckResult({
      correct: result.correct,
      wrong: result.wrong,
      empty: result.empty,
    });
  };

  const handleAutoCheckToggle = (event) => {
    const enabled = event.target.checked;
    setAutoCheck(enabled);
    if (enabled) {
      handleCheck();
    } else {
      setCheckedCells(new Map());
      setCheckResult(null);
    }
  };

  const handleReset = () => {
    crosswordRef.current?.reset();
    guessesRef.current = new Map();
    setCheckedCells(new Map());
    setCheckResult(null);
    setSolved(false);
    setRevealed(false);
    setElapsed(0);
    setTimerRunning(true);
    crosswordRef.current?.focus();
  };

  const handleReveal = () => {
    crosswordRef.current?.fillAllAnswers();
    guessesRef.current = new Map(solutionRef.current);
    setCheckedCells(new Map());
    setCheckResult(null);
    setRevealed(true);
    setSolved(true);
    setTimerRunning(false);
  };

  const title = entry.title || entry.file;
  const author = entry.author;
  const clueCount = entry.acrossCount + entry.downCount;
  const checkSummary = checkResult ? describeCheck(checkResult) : null;

  return (
    <div className="app puzzle-page">
      <div className="puzzle-topbar">
        <a className="back-link" href="#/">
          ← All puzzles
        </a>
        <span className="puzzle-file">{entry.file}</span>
      </div>

      <header className="puzzle-header">
        <h1>{title}</h1>
        {author ? <p className="byline">by {author}</p> : null}
        <p className="puzzle-submeta">
          {entry.width}×{entry.height} · {clueCount} clues
          {entry.difficulty ? ` · ${entry.difficulty}` : ''}
        </p>
      </header>

      {error ? (
        <div className="error-panel" role="alert">
          <p>Could not load puzzle: {error}</p>
          <a className="btn" href="#/">
            Back to puzzles
          </a>
        </div>
      ) : !data ? (
        <p className="loading">Loading puzzle…</p>
      ) : (
        <>
        <section className="solver-panel">
          <div className="solver-toolbar">
            <div className="solver-status">
              <span className="timer" aria-label="Elapsed time">
                ⏱ {formatTime(elapsed)}
              </span>
              {solved ? (
                <span className="solved-badge" role="status">
                  {revealed ? 'Solution revealed' : `Solved in ${formatTime(elapsed)}!`}
                </span>
              ) : (
                <span className="hint">Tab moves to the next clue</span>
              )}
            </div>
            <div className="solver-actions">
              <button type="button" className="btn btn-check" onClick={handleCheck}>
                Check
              </button>
              <label
                className="check-toggle"
                title="Mark squares green or red as you type"
              >
                <input
                  type="checkbox"
                  checked={autoCheck}
                  onChange={handleAutoCheckToggle}
                />
                Auto-check
              </label>
              <button type="button" className="btn" onClick={handleReset}>
                Clear
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => window.print()}
                title="Print a blank puzzle with clues"
              >
                Print
              </button>
              <button type="button" className="btn btn-reveal" onClick={handleReveal}>
                Reveal solution
              </button>
            </div>
          </div>

          {checkSummary ? (
            <p className={`check-result ${checkSummary.tone}`} role="status">
              {checkSummary.text}
            </p>
          ) : null}

          <div
            className="solver"
            ref={solverRef}
            onKeyDownCapture={handleSolverKeyDownCapture}
          >
            <Crossword
              ref={crosswordRef}
              data={data}
              theme={CROSSWORD_THEME}
              useStorage
              storageKey={storageKey}
              onCellChange={handleCellChange}
              onClueSelected={handleClueSelected}
              onCrosswordComplete={handleCrosswordComplete}
            />
          </div>
        </section>
        <PrintablePuzzle
          data={data}
          width={entry.width}
          height={entry.height}
          title={title}
          author={author}
        />
        </>
      )}
    </div>
  );
}
