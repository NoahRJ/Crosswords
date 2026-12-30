export default function PuzzleThumbnail({ pattern, width, height }) {
  if (!pattern?.length || !width || !height) {
    return <div className="puzzle-thumb puzzle-thumb-empty">?</div>;
  }

  const cells = pattern.flatMap((row, r) =>
    [...row].map((ch, c) => (
      <rect
        key={`${r}-${c}`}
        x={c}
        y={r}
        width="1"
        height="1"
        className={ch === '#' ? 'thumb-block' : 'thumb-cell'}
      />
    )),
  );

  return (
    <div className="puzzle-thumb" aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges">
        <rect x="0" y="0" width={width} height={height} className="thumb-bg" />
        {cells}
      </svg>
    </div>
  );
}
