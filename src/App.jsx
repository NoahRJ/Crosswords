import { useMemo } from 'react';
import puzzles from 'virtual:puzzles';
import PuzzleIndex from './pages/PuzzleIndex.jsx';
import PuzzlePage from './pages/PuzzlePage.jsx';
import { useHashRoute } from './lib/router.js';

export default function App() {
  const route = useHashRoute();
  const puzzlesByFile = useMemo(
    () => new Map(puzzles.map((puzzle) => [puzzle.file, puzzle])),
    [],
  );

  if (route.name === 'home') {
    return <PuzzleIndex puzzles={puzzles} />;
  }

  if (route.name === 'puzzle') {
    const puzzle = puzzlesByFile.get(route.file);
    if (puzzle) {
      return <PuzzlePage key={puzzle.file} puzzle={puzzle} />;
    }
  }

  return (
    <div className="app">
      <div className="error-panel">
        <h1>Puzzle not found</h1>
        <p>That puzzle does not exist on this site.</p>
        <a className="btn" href="#/">
          Back to puzzles
        </a>
      </div>
    </div>
  );
}
