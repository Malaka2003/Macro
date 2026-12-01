interface SparklineSvgProps {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
  fill?: boolean;
}

export function SparklineSvg({
  data,
  color = '#10B981',
  height = 36,
  width = 160,
  fill = true,
}: SparklineSvgProps) {
  if (!data || data.length < 2) {
    return (
      <div
        className="w-full opacity-30"
        style={{ height }}
        aria-hidden="true"
      />
    );
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const padY = 4;

  const coords = data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = height - padY - ((val - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="w-full overflow-visible"
      style={{ height }}
      aria-hidden="true"
    >
      {fill && (
        <path d={areaPath} fill={color} fillOpacity={0.14} />
      )}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface FearGreedGaugeProps {
  value: number;
  classification: string;
}

export function FearGreedGauge({ value, classification }: FearGreedGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  // Semi-circle gauge from -180deg to 0deg
  const radius = 44;
  const cx = 60;
  const cy = 56;
  const startAngle = Math.PI;
  const endAngle = Math.PI + (clamped / 100) * Math.PI;

  const startX = cx + radius * Math.cos(startAngle);
  const startY = cy + radius * Math.sin(startAngle);
  const endX = cx + radius * Math.cos(endAngle);
  const endY = cy + radius * Math.sin(endAngle);

  const color =
    clamped >= 60
      ? '#10B981'
      : clamped >= 45
        ? '#F59E0B'
        : '#F43F5E';

  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 120 66" className="h-14 w-24 shrink-0" aria-label={`Fear and Greed ${clamped}`}>
        <path
          d={`M ${cx - radius},${cy} A ${radius},${radius} 0 0 1 ${cx + radius},${cy}`}
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-slate-700/80"
          strokeWidth={10}
          strokeLinecap="round"
        />
        <path
          d={`M ${startX.toFixed(2)},${startY.toFixed(2)} A ${radius},${radius} 0 0 1 ${endX.toFixed(2)},${endY.toFixed(2)}`}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
        />
        <circle cx={endX} cy={endY} r={4} fill="#FFFFFF" stroke={color} strokeWidth={2} />
      </svg>
      <div className="min-w-0">
        <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums leading-none">
          {clamped}
        </div>
        <div
          className="mt-1 text-xs font-semibold truncate"
          style={{ color }}
        >
          {classification}
        </div>
      </div>
    </div>
  );
}
