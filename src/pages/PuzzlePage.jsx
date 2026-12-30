import { useCallback, useEffect, useRef, useState } from 'react';
import { Crossword } from '@jaredreisinger/react-crossword';
import { loadPuzzle, toCrosswordData } from '../lib/puzzle.js';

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

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function PuzzlePage({ puzzle: entry }) {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const crosswordRef = useRef(null);

  const puzzleUrl = `${import.meta.env.BASE_URL}puzzles/${encodeURIComponent(entry.file)}`;

  useEffect(() => {
    let alive = true;

    loadPuzzle(puzzleUrl, entry.file)
      .then((puzzle) => {
        if (!alive) return;
        setMeta(puzzle);
        setData(toCrosswordData(puzzle));
        setTimerRunning(true);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });

    return () => {
      alive = false;
    };
  }, [puzzleUrl, entry.file]);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const id = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleCellChange = useCallback(() => {
    setSolved(false);
    setRevealed(false);
    setTimerRunning(true);
  }, []);

  const handleCrosswordComplete = useCallback((correct) => {
    if (correct) {
      setSolved(true);
      setTimerRunning(false);
    }
  }, []);

  const handleReset = () => {
    crosswordRef.current?.reset();
    setSolved(false);
    setRevealed(false);
    setElapsed(0);
    setTimerRunning(true);
    crosswordRef.current?.focus();
  };

  const handleReveal = () => {
    crosswordRef.current?.fillAllAnswers();
    setRevealed(true);
    setSolved(true);
    setTimerRunning(false);
  };

  const title = meta?.title?.trim() || entry.title || entry.file;
  const author = meta?.author?.trim() || entry.author;
  const clueCount = entry.acrossCount + entry.downCount;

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
                <span className="hint">Progress saves automatically</span>
              )}
            </div>
            <div className="solver-actions">
              <button type="button" className="btn" onClick={handleReset}>
                Clear
              </button>
              <button type="button" className="btn btn-reveal" onClick={handleReveal}>
                Reveal solution
              </button>
            </div>
          </div>

          <div className="solver">
            <Crossword
              ref={crosswordRef}
              data={data}
              theme={CROSSWORD_THEME}
              useStorage
              storageKey={`crosswords:${entry.file}`}
              onCellChange={handleCellChange}
              onCrosswordComplete={handleCrosswordComplete}
            />
          </div>
        </section>
      )}
    </div>
  );
}
