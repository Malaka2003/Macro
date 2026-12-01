import { useMemo } from 'react';
import { LightweightLineChart, type ChartSeriesConfig } from '../charts/LightweightLineChart';
import type { MacroDashboardResponse } from '../types';

interface GlobalLiquidityPageProps {
  data: MacroDashboardResponse | null;
  theme: 'dark' | 'light';
}

export function GlobalLiquidityPage({ data, theme }: GlobalLiquidityPageProps) {
  const metrics = data?.liquidityMetrics || [];
  const globalM2 = metrics.find((m) => m.id === 'GLOBAL_M2');
  const usM2 = metrics.find((m) => m.id === 'US_M2');
  const fedBs = metrics.find((m) => m.id === 'FED_BS');

  const liquidityChartSeries = useMemo<ChartSeriesConfig[]>(() => {
    const out: ChartSeriesConfig[] = [];
    if (globalM2) {
      out.push({
        id: 'gm2',
        label: 'Global M2 Composite ($T)',
        color: '#38BDF8',
        data: globalM2.history,
        areaFill: true,
      });
    }
    if (usM2) {
      out.push({
        id: 'usm2',
        label: 'US M2 Money Supply ($T)',
        color: '#10B981',
        data: usM2.history,
      });
    }
    return out;
  }, [globalM2, usM2]);

  const btcVsLiquiditySeries = useMemo<ChartSeriesConfig[]>(() => {
    if (!data || !globalM2) return [];
    return [
      {
        id: 'btc',
        label: 'Bitcoin (Indexed)',
        color: '#F59E0B',
        data: data.btcHistory.slice(-180),
        areaFill: true,
      },
      {
        id: 'gm2',
        label: 'Global M2 (Indexed)',
        color: '#38BDF8',
        data: globalM2.history.slice(-60),
      },
      ...(fedBs
        ? [
            {
              id: 'fed',
              label: 'Fed Assets (Indexed)',
              color: '#A78BFA',
              data: fedBs.history.slice(-60),
            },
          ]
        : []),
    ];
  }, [data, globalM2, fedBs]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Global Liquidity &amp; Central Bank Balance Sheets
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Tracking US M2 money supply, Fed, ECB, and Bank of Japan balance sheets vs Bitcoin liquidity cycles
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <div
            key={m.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]"
          >
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
              {m.label}
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {m.displayValue}
            </div>
            <div
              className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                m.changePct >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {m.changePct >= 0 ? '▲ +' : '▼ '}
              {m.changePct.toFixed(2)}% recent period
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Global M2 vs US M2 Money Supply ($ Trillions)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Expanding M2 supply historically leads Bitcoin macro uptrends by 8–12 weeks
          </p>
          <div className="mt-3">
            <LightweightLineChart
              series={liquidityChartSeries}
              height={270}
              theme={theme}
              valuePrefix="$"
              valueSuffix="T"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Bitcoin vs Global M2 &amp; Fed Balance Sheet (Indexed to 100)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Normalized comparison of BTC price expansion against central bank liquidity
          </p>
          <div className="mt-3">
            <LightweightLineChart
              series={btcVsLiquiditySeries}
              height={270}
              theme={theme}
              normalizeTo100
            />
          </div>
        </section>
      </div>

      {/* Central Bank Comparison Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Central Bank Balance Sheets &amp; Money Supply Comparison
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                <th className="px-5 py-3 font-semibold">Liquidity Series</th>
                <th className="px-4 py-3 font-semibold">FRED ID</th>
                <th className="px-4 py-3 text-right font-semibold">Latest Level</th>
                <th className="px-4 py-3 text-right font-semibold">Trend %</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
                <th className="px-5 py-3 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {metrics.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">{m.label}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{m.seriesId}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {m.displayValue}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                      m.changePct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {m.changePct >= 0 ? '+' : ''}
                    {m.changePct.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{m.updatedAt}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{m.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
