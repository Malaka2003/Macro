interface ScatterCorrelationSvgProps {
  points: { x: number; y: number; date: string }[];
  pearsonR: number;
  xLabel: string;
  yLabel: string;
}

export function ScatterCorrelationSvg({
  points,
  pearsonR,
  xLabel,
  yLabel,
}: ScatterCorrelationSvgProps) {
  const width = 360;
  const height = 180;
  const padL = 36;
  const padR = 16;
  const padT = 14;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = xs.length ? Math.min(-1, ...xs) : -2;
  const maxX = xs.length ? Math.max(1, ...xs) : 2;
  const minY = ys.length ? Math.min(-5, ...ys) : -10;
  const maxY = ys.length ? Math.max(5, ...ys) : 10;

  const mapX = (x: number) => padL + ((x - minX) / (maxX - minX || 1)) * plotW;
  const mapY = (y: number) => padT + plotH - ((y - minY) / (maxY - minY || 1)) * plotH;

  const zeroX = mapX(0);
  const zeroY = mapY(0);

  // Simple linear regression line for scatter trend
  let trendY1 = zeroY;
  let trendY2 = zeroY;
  if (points.length >= 2) {
    const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
    const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
    let num = 0;
    let den = 0;
    for (const p of points) {
      num += (p.x - meanX) * (p.y - meanY);
      den += (p.x - meanX) * (p.x - meanX);
    }
    const slope = den !== 0 ? num / den : 0;
    const intercept = meanY - slope * meanX;
    trendY1 = Math.max(padT, Math.min(padT + plotH, mapY(slope * minX + intercept)));
    trendY2 = Math.max(padT, Math.min(padT + plotH, mapY(slope * maxX + intercept)));
  }

  const lineColor = pearsonR >= 0 ? '#38BDF8' : '#A78BFA';

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[180px]" aria-label={`${yLabel} vs ${xLabel} scatter chart`}>
      {/* Grid axes */}
      <line
        x1={padL}
        y1={zeroY}
        x2={width - padR}
        y2={zeroY}
        stroke="currentColor"
        className="text-slate-300 dark:text-slate-700"
        strokeDasharray="3 3"
      />
      <line
        x1={zeroX}
        y1={padT}
        x2={zeroX}
        y2={height - padB}
        stroke="currentColor"
        className="text-slate-300 dark:text-slate-700"
        strokeDasharray="3 3"
      />
      <rect
        x={padL}
        y={padT}
        width={plotW}
        height={plotH}
        fill="none"
        stroke="currentColor"
        className="text-slate-200 dark:text-slate-800"
      />

      {/* Trend line */}
      <line
        x1={padL}
        y1={trendY1}
        x2={width - padR}
        y2={trendY2}
        stroke={lineColor}
        strokeWidth={2}
        strokeOpacity={0.85}
      />

      {/* Scatter points */}
      {points.map((pt, idx) => (
        <circle
          key={`${pt.date}-${idx}`}
          cx={mapX(pt.x)}
          cy={mapY(pt.y)}
          r={2.8}
          fill="#38BDF8"
          fillOpacity={0.78}
        >
          <title>{`${pt.date}: ${xLabel} ${pt.x}%, ${yLabel} ${pt.y}%`}</title>
        </circle>
      ))}

      {/* Labels */}
      <text x={padL} y={height - 8} className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]">
        {minX.toFixed(1)}%
      </text>
      <text x={width / 2} y={height - 8} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 font-sans text-[10px]">
        {xLabel}
      </text>
      <text x={width - padR} y={height - 8} textAnchor="end" className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]">
        {maxX.toFixed(1)}%
      </text>
      <text x={padL - 4} y={padT + 8} textAnchor="end" className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]">
        {maxY.toFixed(0)}%
      </text>
      <text x={padL - 4} y={height - padB} textAnchor="end" className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]">
        {minY.toFixed(0)}%
      </text>
    </svg>
  );
}
