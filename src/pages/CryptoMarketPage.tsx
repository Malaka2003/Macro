import { Star, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { LightweightLineChart, type ChartSeriesConfig } from '../charts/LightweightLineChart';
import { SparklineSvg } from '../charts/SparklineSvg';
import type { MacroDashboardResponse, TimeSeriesPoint } from '../types';

interface CryptoMarketPageProps {
  data: MacroDashboardResponse | null;
  theme: 'dark' | 'light';
  watchlistIds: string[];
  onToggleWatchlist: (id: string) => void;
  searchQuery: string;
}

const CHART_ASSETS = [
  { id: 'bitcoin', label: 'BTC / USD', color: '#F59E0B' },
  { id: 'ethereum', label: 'ETH / USD', color: '#38BDF8' },
  { id: 'solana', label: 'SOL / USD', color: '#A78BFA' },
  { id: 'binancecoin', label: 'BNB / USD', color: '#10B981' },
  { id: 'ripple', label: 'XRP / USD', color: '#60A5FA' },
];

const DAYS_OPTIONS = [
  { key: '1', label: '1D' },
  { key: '7', label: '7D' },
  { key: '30', label: '1M' },
  { key: '90', label: '3M' },
  { key: '365', label: '1Y' },
];

function formatCompact(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${n.toLocaleString()}`;
}

function formatPrice(n: number): string {
  if (n >= 1000) return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return `$${n.toFixed(4)}`;
}

export function CryptoMarketPage({
  data,
  theme,
  watchlistIds,
  onToggleWatchlist,
  searchQuery,
}: CryptoMarketPageProps) {
  const [selectedCoinId, setSelectedCoinId] = useState('bitcoin');
  const [days, setDays] = useState('30');
  const [chartSeries, setChartSeries] = useState<TimeSeriesPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setChartLoading(true);
    fetch(`/api/macro/chart?coin=${encodeURIComponent(selectedCoinId)}&days=${encodeURIComponent(days)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!cancelled && res && Array.isArray(res.series)) {
          setChartSeries(res.series);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChartLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCoinId, days]);

  const activeAssetMeta = CHART_ASSETS.find((a) => a.id === selectedCoinId) || CHART_ASSETS[0];
  const chartConfigs = useMemo<ChartSeriesConfig[]>(() => {
    const fallback =
      selectedCoinId === 'bitcoin'
        ? data?.btcHistory || []
        : selectedCoinId === 'ethereum'
          ? data?.ethHistory || []
          : data?.solHistory || [];
    return [
      {
        id: selectedCoinId,
        label: activeAssetMeta.label,
        color: activeAssetMeta.color,
        data: chartSeries.length > 0 ? chartSeries : fallback,
        areaFill: true,
      },
    ];
  }, [chartSeries, selectedCoinId, activeAssetMeta, data]);

  const filteredCoins = useMemo(() => {
    const list = data?.coins || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  }, [data, searchQuery]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Crypto Market &amp; Derivatives Intelligence
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live spot prices, market cap dominance, 24h volume, perpetual funding rates &amp; open interest
          </p>
        </div>
      </div>

      {/* KPI Strip: Dominance, OI, Funding, 24h Vol */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">BTC Dominance</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-500 tabular-nums">
            {data ? `${data.btcDominancePct}%` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            ETH Dominance {data ? `${data.ethDominancePct}%` : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">24h Global Volume</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
            {data ? formatCompact(data.totalVolume24hUsd) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Across CoinGecko spot venues</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Futures Open Interest</div>
          <div className="mt-1 font-mono text-2xl font-bold text-violet-600 dark:text-violet-400 tabular-nums">
            {data ? `${data.derivativesSummary.totalOpenInterestBtc.toLocaleString()} BTC` : '—'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Top perpetual exchanges</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">8h Funding Rates</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            BTC {data ? `${data.derivativesSummary.btcFundingRatePct.toFixed(4)}%` : '—'}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            ETH {data?.derivativesSummary.ethFundingRatePct.toFixed(4) ?? '—'}% · SOL{' '}
            {data?.derivativesSummary.solFundingRatePct.toFixed(4) ?? '—'}%
          </div>
        </div>
      </div>

      {/* TradingView Lightweight Price Chart */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CHART_ASSETS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedCoinId(a.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCoinId === a.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#070E1D]">
            {DAYS_OPTIONS.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => setDays(d.key)}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                  days === d.key
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          {chartLoading && (
            <div className="absolute right-3 top-2 z-10 rounded bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
              Updating chart...
            </div>
          )}
          <LightweightLineChart
            series={chartConfigs}
            height={290}
            theme={theme}
            valuePrefix="$"
          />
        </div>
      </section>

      {/* Full Crypto Comparison Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Crypto Assets &amp; Derivatives Comparison Table
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Asset</th>
                <th className="px-4 py-3 text-right font-semibold">Price (USD)</th>
                <th className="px-4 py-3 text-right font-semibold">24h %</th>
                <th className="px-4 py-3 text-right font-semibold">7d %</th>
                <th className="px-4 py-3 text-right font-semibold">Market Cap</th>
                <th className="px-4 py-3 text-right font-semibold">24h Volume</th>
                <th className="px-4 py-3 text-right font-semibold">Funding (8h)</th>
                <th className="px-4 py-3 font-semibold">7D Trend</th>
                <th className="px-4 py-3 text-right font-semibold">Watch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {filteredCoins.map((c) => {
                const starred = watchlistIds.includes(c.id);
                return (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{c.rank}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {c.image && (
                          <img
                            src={c.image}
                            alt={c.name}
                            referrerPolicy="no-referrer"
                            className="h-6 w-6 rounded-full object-cover"
                          />
                        )}
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{c.name}</div>
                          <div className="font-mono text-[11px] text-slate-500">{c.symbol}</div>
                        </div>
                      </div>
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
                    <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {formatCompact(c.marketCap)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                      {formatCompact(c.volume24h)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {c.fundingRatePct !== null ? `${c.fundingRatePct.toFixed(4)}%` : '—'}
                    </td>
                    <td className="px-4 py-3 w-28">
                      <SparklineSvg
                        data={c.sparkline}
                        color={c.priceChange7d >= 0 ? '#10B981' : '#F43F5E'}
                        height={24}
                        width={96}
                        fill={false}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(c.id)}
                        className={`p-1 rounded cursor-pointer ${
                          starred ? 'text-amber-500' : 'text-slate-400 hover:text-amber-400'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${starred ? 'fill-current' : ''}`} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
