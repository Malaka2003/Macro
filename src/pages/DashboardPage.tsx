import {
  ArrowRight,
  Bitcoin,
  Droplets,
  Globe,
  RefreshCw,
  Star,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { LightweightLineChart, type ChartSeriesConfig } from '../charts/LightweightLineChart';
import { ScatterCorrelationSvg } from '../charts/ScatterCorrelationSvg';
import { FearGreedGauge, SparklineSvg } from '../charts/SparklineSvg';
import type {
  CoinMarketItem,
  MacroDashboardResponse,
  NavSection,
  TimeSeriesPoint,
} from '../types';

interface DashboardPageProps {
  data: MacroDashboardResponse | null;
  isLoading: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  theme: 'dark' | 'light';
  onNavigate: (sec: NavSection) => void;
  watchlistIds: string[];
  onToggleWatchlist: (id: string) => void;
  searchQuery: string;
}

type ChartRange = '1W' | '1M' | '3M' | '1Y';
type OverviewMode = 'MULTI_CRYPTO' | 'BTC_M2';

function formatUsdCompact(val: number): string {
  if (!val) return '—';
  if (val >= 1e12) return `$${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `$${(val / 1e9).toFixed(1)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(1)}M`;
  return `$${val.toLocaleString()}`;
}

function formatCoinPrice(val: number): string {
  if (!val) return '$0.00';
  if (val >= 1000) return `$${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (val >= 1) return `$${val.toFixed(2)}`;
  return `$${val.toFixed(4)}`;
}

function sliceByRange(points: TimeSeriesPoint[], range: ChartRange): TimeSeriesPoint[] {
  const count = range === '1W' ? 7 : range === '1M' ? 30 : range === '3M' ? 90 : 365;
  return points.slice(-count);
}

function CoinAvatar({ coin }: { coin: CoinMarketItem }) {
  const [failed, setFailed] = useState(false);
  if (!coin.image || failed) {
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600/20 font-mono text-[10px] font-bold text-blue-600 dark:text-sky-300 shrink-0">
        {coin.symbol.slice(0, 2)}
      </span>
    );
  }
  return (
    <img
      src={coin.image}
      alt={coin.name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-6 w-6 rounded-full object-cover shrink-0"
    />
  );
}

export function DashboardPage({
  data,
  isLoading,
  isRefreshing,
  onRefresh,
  theme,
  onNavigate,
  watchlistIds,
  onToggleWatchlist,
  searchQuery,
}: DashboardPageProps) {
  const [chartRange, setChartRange] = useState<ChartRange>('1M');
  const [overviewMode, setOverviewMode] = useState<OverviewMode>('MULTI_CRYPTO');
  const [corrIdx, setCorrIdx] = useState(0);

  const btcCoin = useMemo(() => data?.coins.find((c) => c.symbol === 'BTC') || null, [data]);
  const ethCoin = useMemo(() => data?.coins.find((c) => c.symbol === 'ETH') || null, [data]);
  const globalM2 = useMemo(
    () => data?.liquidityMetrics.find((m) => m.id === 'GLOBAL_M2') || null,
    [data]
  );
  const usM2 = useMemo(
    () => data?.liquidityMetrics.find((m) => m.id === 'US_M2') || null,
    [data]
  );

  const mainChartSeries = useMemo<ChartSeriesConfig[]>(() => {
    if (!data) return [];
    if (overviewMode === 'BTC_M2' && globalM2) {
      return [
        {
          id: 'btc',
          label: 'BTC (Indexed)',
          color: '#F59E0B',
          data: sliceByRange(data.btcHistory, '1Y'),
          areaFill: true,
        },
        {
          id: 'gm2',
          label: 'Global M2 (Indexed)',
          color: '#10B981',
          data: globalM2.history.slice(-60),
        },
      ];
    }

    return [
      {
        id: 'btc',
        label: 'BTC',
        color: '#F59E0B',
        data: sliceByRange(data.btcHistory, chartRange),
        areaFill: true,
      },
      {
        id: 'eth',
        label: 'ETH',
        color: '#38BDF8',
        data: sliceByRange(data.ethHistory, chartRange),
      },
      {
        id: 'sol',
        label: 'SOL',
        color: '#A78BFA',
        data: sliceByRange(data.solHistory, chartRange),
      },
    ];
  }, [data, chartRange, overviewMode, globalM2]);

  const liquidityChartSeries = useMemo<ChartSeriesConfig[]>(() => {
    const out: ChartSeriesConfig[] = [];
    if (globalM2) {
      out.push({
        id: 'gm2',
        label: 'Global M2 ($T)',
        color: '#38BDF8',
        data: globalM2.history,
        areaFill: true,
      });
    }
    if (usM2) {
      out.push({
        id: 'usm2',
        label: 'US M2 ($T)',
        color: '#10B981',
        data: usM2.history,
      });
    }
    return out;
  }, [globalM2, usM2]);

  const activeCorrelation = data?.correlations[corrIdx] || data?.correlations[0] || null;

  const filteredTopCoins = useMemo(() => {
    const list = data?.coins || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list.slice(0, 6);
    return list
      .filter((c) => c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [data, searchQuery]);

  if (isLoading && !data) {
    return (
      <div className="space-y-5 p-4 sm:p-6" aria-busy="true">
        <div className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-32 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-5 h-80 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
          <div className="xl:col-span-4 h-80 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
          <div className="xl:col-span-3 h-80 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4 sm:p-6">
      {/* 1. Hero + Market Status Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white px-5 py-5 dark:border-slate-800/90 dark:bg-gradient-to-r dark:from-[#0B162D] dark:via-[#0E1E3D] dark:to-[#091326]">
        {/* Decorative SVG globe grid backdrop in dark navy mode */}
        <svg
          viewBox="0 0 400 200"
          className="pointer-events-none absolute right-24 top-0 h-full w-80 opacity-15 dark:opacity-25"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="globeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="200" cy="110" r="95" fill="url(#globeGlow)" />
          <circle cx="200" cy="110" r="80" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1" />
          <ellipse cx="200" cy="110" rx="80" ry="30" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" />
          <ellipse cx="200" cy="110" rx="34" ry="80" fill="none" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="120" y1="110" x2="280" y2="110" stroke="#60A5FA" strokeOpacity="0.35" />
        </svg>

        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              MACRO<span className="text-blue-600 dark:text-sky-400">VAULT</span>
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
              Connect the Dots Between Crypto &amp; Global Economy
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>CoinGecko Live Prices</span>
              <span aria-hidden="true">·</span>
              <span>FRED Macro &amp; Liquidity</span>
              <span aria-hidden="true">·</span>
              <span>BTC Dominance {data?.btcDominancePct ?? '—'}%</span>
              <span aria-hidden="true">·</span>
              <span>24h Vol {formatUsdCompact(data?.totalVolume24hUsd || 0)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3 dark:border-slate-700/80 dark:bg-[#070E1D]/80 shrink-0">
            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Market Feed Updated
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {data?.fetchedAt
                  ? new Date(data.fetchedAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Syncing...'}
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh dashboard data"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-sky-400 dark:hover:bg-slate-700 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Top 5 KPI Cards Row */}
      <section aria-label="Primary Market KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {/* BTC Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 text-amber-500 shrink-0">
                <Bitcoin className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                Bitcoin (BTC)
              </span>
            </div>
            {btcCoin && (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  btcCoin.priceChange24h >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {btcCoin.priceChange24h >= 0 ? '▲' : '▼'} {Math.abs(btcCoin.priceChange24h).toFixed(2)}%
              </span>
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {btcCoin ? formatCoinPrice(btcCoin.currentPrice) : '—'}
          </div>
          <div className="mt-2">
            <SparklineSvg
              data={btcCoin?.sparkline || []}
              color={(btcCoin?.priceChange24h || 0) >= 0 ? '#10B981' : '#F43F5E'}
            />
          </div>
        </div>

        {/* ETH Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500/15 font-mono text-[11px] font-bold text-sky-500 shrink-0">
                Ξ
              </span>
              <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ethereum (ETH)
              </span>
            </div>
            {ethCoin && (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  ethCoin.priceChange24h >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {ethCoin.priceChange24h >= 0 ? '▲' : '▼'} {Math.abs(ethCoin.priceChange24h).toFixed(2)}%
              </span>
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {ethCoin ? formatCoinPrice(ethCoin.currentPrice) : '—'}
          </div>
          <div className="mt-2">
            <SparklineSvg
              data={ethCoin?.sparkline || []}
              color={(ethCoin?.priceChange24h || 0) >= 0 ? '#38BDF8' : '#F43F5E'}
            />
          </div>
        </div>

        {/* Total Crypto Market Cap Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-500/15 text-violet-500 shrink-0">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                Total Crypto Cap
              </span>
            </div>
            {data && (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  data.globalMarketCapChange24h >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {data.globalMarketCapChange24h >= 0 ? '▲' : '▼'}{' '}
                {Math.abs(data.globalMarketCapChange24h).toFixed(2)}%
              </span>
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatUsdCompact(data?.globalMarketCapUsd || 0)}
          </div>
          <div className="mt-2">
            <SparklineSvg
              data={(data?.btcHistory || []).slice(-20).map((p) => p.value)}
              color="#A78BFA"
            />
          </div>
        </div>

        {/* Fear & Greed Gauge Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
              Fear &amp; Greed Index
            </span>
            <span className="font-mono text-[11px] text-slate-400">0–100</span>
          </div>
          <div className="mt-3">
            <FearGreedGauge
              value={data?.fearGreed.value ?? 50}
              classification={data?.fearGreed.classification || 'Neutral'}
            />
          </div>
        </div>

        {/* Global M2 Supply Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500/15 text-blue-500 dark:text-sky-400 shrink-0">
                <Globe className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                Global M2 Supply
              </span>
            </div>
            {globalM2 && (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  globalM2.changePct >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {globalM2.changePct >= 0 ? '▲' : '▼'} {Math.abs(globalM2.changePct).toFixed(2)}%
              </span>
            )}
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {globalM2?.displayValue || '—'}
          </div>
          <div className="mt-2">
            <SparklineSvg
              data={(globalM2?.history || []).slice(-24).map((p) => p.value)}
              color="#38BDF8"
            />
          </div>
        </div>
      </section>

      {/* 3. Main Row: Crypto Market Overview + Global Economic Indicators + Economic Calendar */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Main Interactive TradingView Chart */}
        <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Crypto Market Overview
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {overviewMode === 'BTC_M2'
                  ? 'BTC vs Global M2 Liquidity (Indexed to 100)'
                  : 'Normalized multi-asset trajectory (Base = 100)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-800 dark:bg-[#070E1D]">
              {(['1W', '1M', '3M', '1Y'] as ChartRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setOverviewMode('MULTI_CRYPTO');
                    setChartRange(r);
                  }}
                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    overviewMode === 'MULTI_CRYPTO' && chartRange === r
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOverviewMode('BTC_M2')}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                  overviewMode === 'BTC_M2'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                BTC+M2
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px] font-semibold">
            {mainChartSeries.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.label}</span>
              </span>
            ))}
          </div>

          <div className="mt-2">
            <LightweightLineChart
              series={mainChartSeries}
              height={235}
              theme={theme}
              normalizeTo100
            />
          </div>
        </div>

        {/* Global Economic Indicators Table */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Global Economic Indicators
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('MACRO')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              <span>View Details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {(data?.macroIndicators || []).map((ind) => (
              <div
                key={ind.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {ind.label}
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-slate-500">
                    {ind.source} · {ind.updatedAt}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {ind.displayValue}
                  </span>
                  <span
                    className={`w-16 text-right font-semibold ${
                      ind.direction === 'UP'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : ind.direction === 'DOWN'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {ind.direction === 'UP' ? '▲ ' : ind.direction === 'DOWN' ? '▼ ' : '— '}
                    {ind.displayChange}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Economic Calendar */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Economic Calendar
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('CALENDAR')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-2 space-y-2.5">
            {(data?.economicCalendar || []).slice(0, 4).map((ev) => {
              const [mon, day] = ev.dateLabel.split(' ');
              return (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2.5 rounded-lg border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800/70 dark:bg-[#081021]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 flex-col items-center justify-center rounded-lg border border-slate-200 bg-white font-mono dark:border-slate-700 dark:bg-slate-900 shrink-0">
                      <span className="text-[9px] font-bold uppercase text-blue-600 dark:text-sky-400">
                        {mon}
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white leading-none">
                        {day}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {ev.title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {ev.timeUtc} · in {ev.daysUntil}d
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                      ev.impact === 'HIGH'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {ev.impact}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Bottom Row: Market Correlation + Global Liquidity Trends + Top Cryptos by Market Cap */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Market Correlation */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2 pb-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Market Correlation
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {activeCorrelation ? `${activeCorrelation.label} (r = ${activeCorrelation.pearsonR})` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('CORRELATIONS')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              <span>View Chart</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-1 pb-2">
            {(data?.correlations || []).map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCorrIdx(idx)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  corrIdx === idx
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-300'
                }`}
              >
                {c.assetB}
              </button>
            ))}
          </div>

          {activeCorrelation && (
            <ScatterCorrelationSvg
              points={activeCorrelation.scatterPoints}
              pearsonR={activeCorrelation.pearsonR}
              xLabel={`${activeCorrelation.assetB} Δ%`}
              yLabel="BTC Δ%"
            />
          )}
        </div>

        {/* Global Liquidity Trends */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2 pb-2">
            <div className="flex items-center gap-2">
              <Droplets className="h-4 w-4 text-sky-500" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Global Liquidity Trends
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('LIQUIDITY')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              <span>View Details</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-semibold pb-1">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              <span>Global M2 ({globalM2?.displayValue || '—'})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>US M2 ({usM2?.displayValue || '—'})</span>
            </span>
          </div>

          <LightweightLineChart
            series={liquidityChartSeries}
            height={185}
            theme={theme}
            valuePrefix="$"
            valueSuffix="T"
          />
        </div>

        {/* Top Cryptos by Market Cap Table */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800/90 dark:bg-[#0C1528]">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800/80">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Top Cryptos by Market Cap
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('CRYPTO')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-sky-400 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="mt-1 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                  <th className="py-2 font-semibold">#</th>
                  <th className="py-2 font-semibold">Coin</th>
                  <th className="py-2 text-right font-semibold">Price</th>
                  <th className="py-2 text-right font-semibold">24h</th>
                  <th className="py-2 text-right font-semibold">Mkt Cap</th>
                  <th className="py-2 text-right font-semibold">Pin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredTopCoins.map((coin) => {
                  const starred = watchlistIds.includes(coin.id);
                  return (
                    <tr
                      key={coin.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 font-mono text-slate-500 tabular-nums">{coin.rank}</td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <CoinAvatar coin={coin} />
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {coin.symbol}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatCoinPrice(coin.currentPrice)}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono font-semibold tabular-nums ${
                          coin.priceChange24h >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {coin.priceChange24h >= 0 ? (
                          <TrendingUp className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                        )}
                        {Math.abs(coin.priceChange24h).toFixed(2)}%
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatUsdCompact(coin.marketCap)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onToggleWatchlist(coin.id)}
                          aria-label={starred ? `Remove ${coin.symbol} from watchlist` : `Add ${coin.symbol} to watchlist`}
                          className={`p-1 rounded cursor-pointer ${
                            starred
                              ? 'text-amber-500'
                              : 'text-slate-400 hover:text-amber-400'
                          }`}
                        >
                          <Star className={`h-3.5 w-3.5 ${starred ? 'fill-current' : ''}`} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
