import { ArrowLeftRight, TrendingDown, TrendingUp } from 'lucide-react';
import type { AnalyzedArticle } from '../types';

interface SentimentSummaryStripProps {
  articles: AnalyzedArticle[];
  incomingCount: number;
  siteTitle: string;
}

export function SentimentSummaryStrip({
  articles,
  incomingCount,
  siteTitle,
}: SentimentSummaryStripProps) {
  const total = articles.length;
  const bullishCount = articles.filter((a) => a.sentiment === 'BULLISH').length;
  const bearishCount = articles.filter((a) => a.sentiment === 'BEARISH').length;
  const mixedCount = articles.filter((a) => a.sentiment === 'MIXED' || a.sentiment === 'NEUTRAL').length;
  const dualAgreeCount = articles.filter((a) => a.consensusStatus === 'DUAL_AGREE').length;

  const bullishPct = total > 0 ? Math.round((bullishCount / total) * 100) : 0;
  const bearishPct = total > 0 ? Math.round((bearishCount / total) * 100) : 0;
  const mixedPct = Math.max(0, 100 - bullishPct - bearishPct);

  let overallBias = 'Balanced';
  let biasColor = 'text-slate-900 dark:text-white';
  let biasSurface = 'bg-white dark:bg-[#0C1528]';
  if (bullishCount > bearishCount) {
    overallBias = 'Bullish Bias';
    biasColor = 'text-emerald-700 dark:text-emerald-400';
    biasSurface = 'bg-emerald-50/45 dark:bg-emerald-950/20';
  } else if (bearishCount > bullishCount) {
    overallBias = 'Bearish Bias';
    biasColor = 'text-rose-700 dark:text-rose-400';
    biasSurface = 'bg-rose-50/45 dark:bg-rose-950/20';
  } else if (total > 0 && mixedCount > 0) {
    overallBias = 'Mixed / Cautious';
    biasColor = 'text-amber-700 dark:text-amber-400';
    biasSurface = 'bg-amber-50/45 dark:bg-amber-950/20';
  }

  return (
    <section
      aria-label="Feed sentiment overview"
      className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]"
    >
      <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800">
        <div className={`px-4 py-4 sm:px-6 ${biasSurface}`}>
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
            {siteTitle || 'Archive Feed'}
          </div>
          <div className={`mt-1 flex items-center gap-2 font-display text-xl font-bold ${biasColor}`}>
            {bullishCount > bearishCount && <TrendingUp className="h-5 w-5" aria-hidden="true" />}
            {bearishCount > bullishCount && <TrendingDown className="h-5 w-5" aria-hidden="true" />}
            {bullishCount === bearishCount && total > 0 && (
              <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
            )}
            <span>{total === 0 ? '—' : overallBias}</span>
          </div>
          {total > 0 ? (
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 flex" aria-hidden="true">
              <div className="bg-emerald-500 transition-all" style={{ width: `${bullishPct}%` }} />
              <div className="bg-amber-400 transition-all" style={{ width: `${mixedPct}%` }} />
              <div className="bg-rose-500 transition-all" style={{ width: `${bearishPct}%` }} />
            </div>
          ) : (
            <div className="mt-1 text-xs text-slate-500">Waiting for feed</div>
          )}
        </div>

        <div className="bg-emerald-50/35 px-4 py-4 sm:px-6 dark:bg-emerald-950/15">
          <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">Bullish Signals</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {bullishCount}
            </span>
            <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              ({bullishPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950" aria-hidden="true">
            <div className="h-full bg-emerald-600 transition-all" style={{ width: `${bullishPct}%` }} />
          </div>
        </div>

        <div className="bg-rose-50/35 px-4 py-4 sm:px-6 dark:bg-rose-950/15">
          <div className="text-xs font-medium text-rose-800 dark:text-rose-300">Bearish Signals</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-rose-700 dark:text-rose-400 tabular-nums">
              {bearishCount}
            </span>
            <span className="font-mono text-xs font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
              ({bearishPct}%)
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rose-100 dark:bg-rose-950" aria-hidden="true">
            <div className="h-full bg-rose-600 transition-all" style={{ width: `${bearishPct}%` }} />
          </div>
        </div>

        <div className="bg-blue-50/35 px-4 py-4 sm:px-6 dark:bg-blue-950/20">
          <div className="text-xs font-medium text-blue-800 dark:text-sky-300">Incoming &amp; Consensus</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-blue-700 dark:text-sky-400 tabular-nums">
              {incomingCount}
            </span>
            <span className="font-mono text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
              new · {dualAgreeCount} dual-agree
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            {total} total analyzed · {mixedCount} mixed/neutral
          </div>
        </div>
      </div>
    </section>
  );
}
