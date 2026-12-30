import PuzzleThumbnail from '../components/PuzzleThumbnail.jsx';
import { puzzleHref } from '../lib/router.js';

function PuzzleCard({ puzzle }) {
  const clueCount = puzzle.acrossCount + puzzle.downCount;

  return (
    <a className="puzzle-card" href={puzzleHref(puzzle.file)}>
      <PuzzleThumbnail
        pattern={puzzle.pattern}
        width={puzzle.width}
        height={puzzle.height}
      />
      <div className="puzzle-card-body">
        <h2>{puzzle.title}</h2>
        {puzzle.author ? <p className="puzzle-author">by {puzzle.author}</p> : null}
        <ul className="puzzle-facts">
          <li>
            {puzzle.width}×{puzzle.height}
          </li>
          <li>{clueCount} clues</li>
          {puzzle.difficulty ? <li>{puzzle.difficulty}</li> : null}
          {puzzle.date ? <li>{puzzle.date}</li> : null}
        </ul>
      </div>
      <span className="puzzle-card-cta" aria-hidden="true">
        Solve →
      </span>
    </a>
  );
}

export default function PuzzleIndex({ puzzles }) {
  return (
    <div className="app home-page">
      <header className="home-hero">
        <p className="eyebrow">Crosswords</p>
        <h1>Pick a puzzle and start solving</h1>
        <p className="tagline">
          Solve in your browser — your progress is saved automatically.
        </p>
      </header>

      {puzzles.length === 0 ? (
        <div className="empty-state">
          <h2>No puzzles published yet</h2>
          <p>
            Add an <code>.ipuz</code> file to <code>public/puzzles/</code> and
            push to publish it here.
          </p>
        </div>
      ) : (
        <section className="puzzle-grid" aria-label="Available puzzles">
          {puzzles.map((puzzle) => (
            <PuzzleCard key={puzzle.file} puzzle={puzzle} />
          ))}
        </section>
      )}
    </div>
  );
}
