function buildPrintGrid(data) {
  const cells = new Map();
  const clues = { across: [], down: [] };

  for (const direction of ['across', 'down']) {
    const entries = Object.entries(data[direction]).sort(
      ([a], [b]) => Number(a) - Number(b),
    );
    for (const [number, clue] of entries) {
      clues[direction].push({ number, clue: clue.clue });
      const across = direction === 'across';
      for (let i = 0; i < clue.answer.length; i++) {
        const row = clue.row + (across ? 0 : i);
        const col = clue.col + (across ? i : 0);
        const key = `${row},${col}`;
        const existing = cells.get(key);
        if (existing) {
          if (i === 0) {
            existing.isStart = true;
            if (!existing.number) existing.number = number;
          }
        } else {
          cells.set(key, {
            row,
            col,
            number: i === 0 ? number : null,
            isStart: i === 0,
          });
        }
      }
    }
  }

  return { cells, clues };
}

export default function PrintablePuzzle({ data, width, height, title, author }) {
  if (!data || !width || !height) return null;

  const { cells, clues } = buildPrintGrid(data);
  const gridMaxWidth = `min(5.5in, ${(6 * width) / height}in)`;

  const cellRects = [];
  const numberTexts = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = cells.get(`${row},${col}`);
      if (!cell) {
        cellRects.push(
          <rect
            key={`block-${row}-${col}`}
            x={col}
            y={row}
            width="1"
            height="1"
            className="print-cell-block"
          />,
        );
        continue;
      }
      cellRects.push(
        <rect
          key={`cell-${row}-${col}`}
          x={col}
          y={row}
          width="1"
          height="1"
          className="print-cell"
        />,
      );
      if (cell.isStart) {
        numberTexts.push(
          <text
            key={`num-${row}-${col}`}
            x={col + 0.08}
            y={row + 0.3}
            fontSize="0.3"
            fontFamily="system-ui, sans-serif"
            className="print-cell-number"
          >
            {cell.number}
          </text>,
        );
      }
    }
  }

  return (
    <section className="print-sheet" aria-label="Printable puzzle">
      <header className="print-header">
        <h1>{title}</h1>
        {author ? <p className="print-author">by {author}</p> : null}
      </header>

      <div className="print-grid" style={{ maxWidth: gridMaxWidth }}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Crossword grid">
          <rect
            x="0"
            y="0"
            width={width}
            height={height}
            className="print-grid-border"
          />
          {cellRects}
          {numberTexts}
        </svg>
      </div>

      <div className="print-clues">
        {['across', 'down'].map((direction) => (
          <section key={direction} className={`print-clue-section print-${direction}`}>
            <h2>{direction === 'across' ? 'Across' : 'Down'}</h2>
            <ol className="print-clue-list">
              {clues[direction].map(({ number, clue }) => (
                <li key={number}>
                  <span className="print-clue-number">{number}</span>
                  <span className="print-clue-text">{clue}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </section>
  );
}
