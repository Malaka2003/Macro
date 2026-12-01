import { Activity, Bell, Calendar, TrendingDown, TrendingUp } from 'lucide-react';
import type { AnalyzedArticle, MacroDashboardResponse, NavSection } from '../types';

export interface LiveAlertItem {
  id: string;
  severity: 'HIGH' | 'MEDIUM' | 'INFO';
  category: string;
  title: string;
  detail: string;
  targetSection: NavSection;
}

export function computeLiveAlerts(
  data: MacroDashboardResponse | null,
  articles: AnalyzedArticle[]
): LiveAlertItem[] {
  const alerts: LiveAlertItem[] = [];

  if (data) {
    if (data.fearGreed.value >= 70) {
      alerts.push({
        id: 'alert-fng-greed',
        severity: 'MEDIUM',
        category: 'Sentiment Extreme',
        title: `Fear & Greed Index Elevated at ${data.fearGreed.value} (${data.fearGreed.classification})`,
        detail: 'Crypto sentiment is stretched into Greed territory; watch perpetual funding rates for leverage crowding.',
        targetSection: 'CRYPTO',
      });
    } else if (data.fearGreed.value <= 30) {
      alerts.push({
        id: 'alert-fng-fear',
        severity: 'HIGH',
        category: 'Sentiment Extreme',
        title: `Fear & Greed Index in ${data.fearGreed.classification} (${data.fearGreed.value})`,
        detail: 'Market sentiment is deeply risk-averse; historically aligns with macro accumulation zones.',
        targetSection: 'CRYPTO',
      });
    }

    for (const coin of data.coins.slice(0, 6)) {
      if (Math.abs(coin.priceChange24h) >= 3) {
        alerts.push({
          id: `alert-coin-${coin.id}`,
          severity: Math.abs(coin.priceChange24h) >= 6 ? 'HIGH' : 'MEDIUM',
          category: 'Crypto Move',
          title: `${coin.name} (${coin.symbol}) moved ${coin.priceChange24h >= 0 ? '+' : ''}${coin.priceChange24h.toFixed(2)}% in 24h`,
          detail: `Current price $${coin.currentPrice.toLocaleString()} with $${(coin.volume24h / 1e9).toFixed(2)}B 24h volume.`,
          targetSection: 'CRYPTO',
        });
      }
    }

    for (const ev of data.economicCalendar.filter((e) => e.impact === 'HIGH' && e.daysUntil <= 16)) {
      alerts.push({
        id: `alert-cal-${ev.id}`,
        severity: 'HIGH',
        category: 'Macro Event',
        title: `${ev.title} in ${ev.daysUntil} days (${ev.dateLabel})`,
        detail: `Scheduled ${ev.timeUtc} (${ev.source}). Previous reading: ${ev.previous}.`,
        targetSection: 'CALENDAR',
      });
    }
  }

  for (const art of articles.filter((a) => a.isNew).slice(0, 4)) {
    alerts.push({
      id: `alert-news-${art.id}`,
      severity: art.impact === 'HIGH' ? 'HIGH' : 'INFO',
      category: `${art.sentiment} Signal`,
      title: art.headlineEn || art.title,
      detail: `${art.sourceName} · ${art.sentiment} (${art.confidence}% confidence)`,
      targetSection: 'SIGNALS',
    });
  }

  return alerts;
}

interface AlertsPageProps {
  data: MacroDashboardResponse | null;
  articles: AnalyzedArticle[];
  onNavigate: (sec: NavSection) => void;
}

export function AlertsPage({ data, articles, onNavigate }: AlertsPageProps) {
  const alerts = computeLiveAlerts(data, articles);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Live Market &amp; Macro Alerts
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Real-time alerts triggered from Fear &amp; Greed extremes, 24h crypto swings, FOMC/CPI countdowns, and incoming AI news signals
        </p>
      </div>

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#0C1528]">
          <Bell className="mx-auto h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
            No active threshold alerts right now
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Alerts appear automatically when macro releases approach or crypto volatility spikes.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#0C1528]"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${
                    al.severity === 'HIGH'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : al.severity === 'MEDIUM'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-blue-500/15 text-blue-600 dark:text-sky-400'
                  }`}
                >
                  {al.category.includes('Macro') ? (
                    <Calendar className="h-4 w-4" />
                  ) : al.category.includes('BULLISH') ? (
                    <TrendingUp className="h-4 w-4" />
                  ) : al.category.includes('BEARISH') ? (
                    <TrendingDown className="h-4 w-4" />
                  ) : (
                    <Activity className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <span
                      className={
                        al.severity === 'HIGH'
                          ? 'text-rose-600 dark:text-rose-400'
                          : al.severity === 'MEDIUM'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-blue-600 dark:text-sky-400'
                      }
                    >
                      {al.severity}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{al.category}</span>
                  </div>
                  <h2 className="mt-0.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                    {al.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{al.detail}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(al.targetSection)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inspect
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
