import { useMemo, useState } from 'react';
import { LightweightLineChart, type ChartSeriesConfig } from '../charts/LightweightLineChart';
import { ScatterCorrelationSvg } from '../charts/ScatterCorrelationSvg';
import type { CorrelationSeries, MacroDashboardResponse } from '../types';

interface CorrelationsPageProps {
  data: MacroDashboardResponse | null;
  theme: 'dark' | 'light';
}

export function CorrelationsPage({ data, theme }: CorrelationsPageProps) {
  const correlations = data?.correlations || [];
  const [selectedId, setSelectedId] = useState<CorrelationSeries['id']>('BTC_DXY');

  const active = useMemo(
    () => correlations.find((c) => c.id === selectedId) || correlations[0] || null,
    [correlations, selectedId]
  );

  const dualSeries = useMemo<ChartSeriesConfig[]>(() => {
    if (!active) return [];
    return [
      {
        id: 'btc',
        label: 'Bitcoin (Indexed to 100)',
        color: '#F59E0B',
        data: active.btcIndexed,
        areaFill: true,
      },
      {
        id: 'macro',
        label: `${active.assetB} (Indexed to 100)`,
        color: '#38BDF8',
        data: active.macroIndexed,
      },
    ];
  }, [active]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Crypto vs Macro Correlation Analysis
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Comparing Bitcoin historical behavior against US Dollar Index (DXY), US M2 Money Supply, and S&amp;P 500
        </p>
      </div>

      {/* Pair Tabs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {correlations.map((c) => {
          const isSelected = active?.id === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-50/70 dark:border-sky-400 dark:bg-blue-950/35'
                  : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-[#0C1528]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">{c.label}</span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    c.pearsonR >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-violet-600 dark:text-violet-400'
                  }`}
                >
                  r = {c.pearsonR}
                </span>
              </div>
              <div className="mt-1 text-xs font-semibold text-blue-600 dark:text-sky-400">
                {c.regime}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                {c.interpretation}
              </p>
            </button>
          );
        })}
      </div>

      {active && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {active.label} — Indexed Performance (Base = 100)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Visualizing relative divergence and regime shifts across 120 daily intervals
            </p>
            <div className="mt-3">
              <LightweightLineChart series={dualSeries} height={270} theme={theme} />
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Return Dispersion Scatter ({active.assetA} vs {active.assetB})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pearson r = {active.pearsonR} ({active.regime})
            </p>
            <div className="mt-4">
              <ScatterCorrelationSvg
                points={active.scatterPoints}
                pearsonR={active.pearsonR}
                xLabel={`${active.assetB} Δ%`}
                yLabel="BTC Δ%"
              />
            </div>
          </section>
        </div>
      )}

      {/* Historical Correlation Comparison Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Macro Correlation Matrix Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                <th className="px-5 py-3 font-semibold">Pair</th>
                <th className="px-4 py-3 text-right font-semibold">Pearson (r)</th>
                <th className="px-4 py-3 font-semibold">Regime</th>
                <th className="px-5 py-3 font-semibold">Macro Interpretation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {correlations.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{c.label}</td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-bold tabular-nums ${
                      c.pearsonR >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-violet-600 dark:text-violet-400'
                    }`}
                  >
                    {c.pearsonR}
                  </td>
                  <td className="px-4 py-3 font-semibold text-blue-600 dark:text-sky-400">{c.regime}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{c.interpretation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
