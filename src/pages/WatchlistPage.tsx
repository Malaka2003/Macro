import { ArrowRight, Star, TrendingDown, TrendingUp } from 'lucide-react';
import type { MacroDashboardResponse, NavSection } from '../types';

interface WatchlistPageProps {
  data: MacroDashboardResponse | null;
  watchlistIds: string[];
  onToggleWatchlist: (id: string) => void;
  onNavigate: (sec: NavSection) => void;
}

function formatPrice(val: number): string {
  if (val >= 1000) return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  return `$${val.toFixed(4)}`;
}

export function WatchlistPage({
  data,
  watchlistIds,
  onToggleWatchlist,
  onNavigate,
}: WatchlistPageProps) {
  const watchedCoins = (data?.coins || []).filter((c) => watchlistIds.includes(c.id));
  const keyMacro = (data?.macroIndicators || []).slice(0, 4);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Personal Watchlist
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track your pinned crypto assets alongside core macro drivers
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('CRYPTO')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
        >
          <span>Browse All Coins</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Pinned Crypto Assets ({watchedCoins.length})
          </h2>
        </div>

        {watchedCoins.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Your crypto watchlist is empty
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Click the star icon on any asset in Dashboard or Crypto Intelligence to pin it here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                  <th className="px-5 py-3 font-semibold">Asset</th>
                  <th className="px-4 py-3 text-right font-semibold">Price (USD)</th>
                  <th className="px-4 py-3 text-right font-semibold">24h Change</th>
                  <th className="px-4 py-3 text-right font-semibold">7d Change</th>
                  <th className="px-4 py-3 text-right font-semibold">Funding (8h)</th>
                  <th className="px-5 py-3 text-right font-semibold">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {watchedCoins.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                      {c.name} <span className="font-mono text-slate-400">({c.symbol})</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatPrice(c.currentPrice)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        c.priceChange24h >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {c.priceChange24h >= 0 ? (
                        <TrendingUp className="mr-0.5 inline h-3 w-3" />
                      ) : (
                        <TrendingDown className="mr-0.5 inline h-3 w-3" />
                      )}
                      {Math.abs(c.priceChange24h).toFixed(2)}%
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        c.priceChange7d >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {c.priceChange7d >= 0 ? '+' : ''}
                      {c.priceChange7d.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {c.fundingRatePct !== null ? `${c.fundingRatePct.toFixed(4)}%` : '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(c.id)}
                        aria-label={`Remove ${c.symbol}`}
                        className="text-amber-500 hover:text-amber-600 cursor-pointer"
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Core Macro Watch Indicators
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('MACRO')}
            className="text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
          >
            Inspect Macro Charts
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {keyMacro.map((m) => (
            <div
              key={m.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#081021]"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">{m.label}</div>
              <div className="mt-1 flex items-baseline justify-between font-mono">
                <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  {m.displayValue}
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums ${
                    m.direction === 'UP'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : m.direction === 'DOWN'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500'
                  }`}
                >
                  {m.displayChange}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
