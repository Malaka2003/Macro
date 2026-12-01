import { useMemo, useState } from 'react';
import { LightweightLineChart, type ChartSeriesConfig } from '../charts/LightweightLineChart';
import type { MacroDashboardResponse } from '../types';

interface MacroDataPageProps {
  data: MacroDashboardResponse | null;
  theme: 'dark' | 'light';
}

export function MacroDataPage({ data, theme }: MacroDataPageProps) {
  const indicators = data?.macroIndicators || [];
  const [selectedId, setSelectedId] = useState<string>('US_CPI');

  const activeIndicator = useMemo(
    () => indicators.find((i) => i.id === selectedId) || indicators[0] || null,
    [indicators, selectedId]
  );

  const chartSeries = useMemo<ChartSeriesConfig[]>(() => {
    if (!activeIndicator) return [];
    return [
      {
        id: activeIndicator.id,
        label: activeIndicator.label,
        color: '#38BDF8',
        data: activeIndicator.history,
        areaFill: true,
      },
    ];
  }, [activeIndicator]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          US &amp; Global Macroeconomic Indicators
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Direct FRED, Federal Reserve, BLS, and BEA series tracking inflation, interest rates, labor, GDP, and USD strength
        </p>
      </div>

      {/* Indicator Selector Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {indicators.map((ind) => {
          const isSelected = activeIndicator?.id === ind.id;
          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => setSelectedId(ind.id)}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-50/70 dark:border-sky-400 dark:bg-blue-950/35'
                  : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-[#0C1528] dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {ind.label}
                </span>
                <span className="font-mono text-[11px] text-slate-400">{ind.seriesId}</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {ind.displayValue}
                </span>
                <span
                  className={`font-mono text-xs font-bold tabular-nums ${
                    ind.direction === 'UP'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : ind.direction === 'DOWN'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500'
                  }`}
                >
                  {ind.displayChange}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                {ind.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Historical Chart */}
      {activeIndicator && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {activeIndicator.label} — Historical Trend ({activeIndicator.source})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest observation: {activeIndicator.updatedAt} · Current reading {activeIndicator.displayValue}
              </p>
            </div>
          </div>

          <LightweightLineChart
            series={chartSeries}
            height={280}
            theme={theme}
            valueSuffix={activeIndicator.unit === '%' ? '%' : ''}
          />
        </section>
      )}

      {/* Macro Comparison Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Macroeconomic Data Comparison Table
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                <th className="px-5 py-3 font-semibold">Indicator</th>
                <th className="px-4 py-3 font-semibold">FRED ID</th>
                <th className="px-4 py-3 text-right font-semibold">Latest Reading</th>
                <th className="px-4 py-3 text-right font-semibold">Period Delta</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-5 py-3 font-semibold">Crypto Impact Context</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {indicators.map((ind) => (
                <tr
                  key={ind.id}
                  onClick={() => setSelectedId(ind.id)}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                    {ind.label}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{ind.seriesId}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {ind.displayValue}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                      ind.direction === 'UP'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : ind.direction === 'DOWN'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {ind.displayChange}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{ind.updatedAt}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{ind.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
