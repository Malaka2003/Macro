import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  LineSeries,
  createChart,
  type IChartApi,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import type { TimeSeriesPoint } from '../types';

export interface ChartSeriesConfig {
  id: string;
  label: string;
  color: string;
  data: TimeSeriesPoint[];
  areaFill?: boolean;
  priceScaleId?: 'left' | 'right';
}

interface LightweightLineChartProps {
  series: ChartSeriesConfig[];
  height?: number;
  theme: 'dark' | 'light';
  normalizeTo100?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
}

function toChartTime(raw: string): Time {
  if (/^\d+$/.test(raw)) {
    return Number(raw) as UTCTimestamp;
  }
  return raw as Time;
}

function normalizeSeriesData(
  points: TimeSeriesPoint[],
  normalizeTo100: boolean
): { time: Time; value: number }[] {
  const dedup = new Map<string, number>();
  for (const pt of points) {
    if (Number.isFinite(pt.value)) {
      dedup.set(pt.time, pt.value);
    }
  }
  const sorted = Array.from(dedup.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  if (sorted.length === 0) return [];
  const base = sorted[0][1] || 1;

  return sorted.map(([t, val]) => ({
    time: toChartTime(t),
    value: normalizeTo100 && base > 0 ? Number(((val / base) * 100).toFixed(2)) : val,
  }));
}

export function LightweightLineChart({
  series,
  height = 260,
  theme,
  normalizeTo100 = false,
  valuePrefix = '',
  valueSuffix = '',
}: LightweightLineChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isDark = theme === 'dark';
    const hasLeftScale = series.some((s) => s.priceScaleId === 'left');

    const chart = createChart(el, {
      width: el.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: isDark ? '#94A3B8' : '#475569',
        fontFamily: "'JetBrains Mono', 'Inter', sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.06)' },
        horzLines: { color: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.06)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: isDark ? 'rgba(59, 130, 246, 0.45)' : 'rgba(37, 99, 235, 0.4)',
          labelBackgroundColor: isDark ? '#1E293B' : '#0F172A',
        },
        horzLine: {
          color: isDark ? 'rgba(59, 130, 246, 0.45)' : 'rgba(37, 99, 235, 0.4)',
          labelBackgroundColor: isDark ? '#1E293B' : '#0F172A',
        },
      },
      rightPriceScale: {
        borderColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.12)',
      },
      leftPriceScale: {
        visible: hasLeftScale,
        borderColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.12)',
      },
      timeScale: {
        borderColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.12)',
        timeVisible: true,
        secondsVisible: false,
      },
      localization: {
        priceFormatter: (price: number) => {
          if (normalizeTo100) return `${price.toFixed(1)}`;
          if (Math.abs(price) >= 1000) {
            return `${valuePrefix}${Math.round(price).toLocaleString()}${valueSuffix}`;
          }
          return `${valuePrefix}${price.toFixed(2)}${valueSuffix}`;
        },
      },
    });

    chartRef.current = chart;

    for (const s of series) {
      const cleaned = normalizeSeriesData(s.data, normalizeTo100);
      if (cleaned.length === 0) continue;

      if (s.areaFill) {
        const area = chart.addSeries(AreaSeries, {
          lineColor: s.color,
          topColor: `${s.color}38`,
          bottomColor: `${s.color}03`,
          lineWidth: 2,
          priceScaleId: s.priceScaleId || 'right',
        });
        area.setData(cleaned);
      } else {
        const line = chart.addSeries(LineSeries, {
          color: s.color,
          lineWidth: 2,
          priceScaleId: s.priceScaleId || 'right',
        });
        line.setData(cleaned);
      }
    }

    chart.timeScale().fitContent();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width } = entry.contentRect;
        if (width > 0) {
          chart.applyOptions({ width });
        }
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [series, height, theme, normalizeTo100, valuePrefix, valueSuffix]);

  return <div ref={containerRef} className="w-full" style={{ height }} />;
}
