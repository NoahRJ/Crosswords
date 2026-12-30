import { useEffect, useState } from 'react';
import Crossword from '@jaredreisinger/react-crossword';
import { loadPuzzle, toCrosswordData } from './lib/puzzle';

// Puzzle asset, served from /public. BASE_URL keeps this correct under a
// GitHub Pages sub-path once `base` is configured for the deploy.
const PUZZLE_URL = `${import.meta.env.BASE_URL}puzzles/test_puzzle.puz`;

export default function App() {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    loadPuzzle(PUZZLE_URL, 'test_puzzle.puz')
      .then((puzzle) => {
        if (!alive) return;
        setMeta(puzzle);
        setData(toCrosswordData(puzzle));
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <p className="error">Could not load puzzle: {error}</p>;
  if (!data) return <p className="loading">Loading puzzle…</p>;

  return (
    <div className="app">
      <header className="app-header">
        <h1>{meta.title || 'Crossword'}</h1>
        {meta.author ? <p className="byline">by {meta.author}</p> : null}
      </header>
      <Crossword data={data} />
    </div>
  );
}
