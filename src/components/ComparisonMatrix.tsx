import { ArrowUpDown, Cpu, ExternalLink, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo } from 'react';
import type { AnalyzedArticle, ModelVerdict } from '../types';
import type { SortMode } from './NewsFeedList';
import { SentimentBadge } from './SentimentBadge';
import type { LanguageMode } from './SiteControlBar';

interface ComparisonMatrixProps {
  articles: AnalyzedArticle[];
  allArticles: AnalyzedArticle[];
  selectedId: string | null;
  onSelectArticle: (article: AnalyzedArticle) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  sortMode: SortMode;
  onChangeSort: (mode: SortMode) => void;
  languageMode: LanguageMode;
  onOpenDeepSeekLogin: () => void;
  isLoading: boolean;
}

interface SourceSummaryRow {
  sourceName: string;
  total: number;
  bullish: number;
  bearish: number;
  other: number;
  avgConfidence: number;
  dualAgreeCount: number;
}

function getVerdictByProvider(verdicts: ModelVerdict[], provider: 'Gemini' | 'DeepSeek'): ModelVerdict | null {
  return verdicts.find((v) => v.provider === provider) || null;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return 'Archive';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Archive';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ComparisonMatrix({
  articles,
  allArticles,
  selectedId,
  onSelectArticle,
  searchQuery,
  onChangeSearch,
  sortMode,
  onChangeSort,
  languageMode,
  onOpenDeepSeekLogin,
  isLoading,
}: ComparisonMatrixProps) {
  const sourceRows = useMemo<SourceSummaryRow[]>(() => {
    const grouped = new Map<string, AnalyzedArticle[]>();
    for (const item of allArticles) {
      const key = item.sourceName || 'Source Feed';
      const list = grouped.get(key) || [];
      list.push(item);
      grouped.set(key, list);
    }

    return Array.from(grouped.entries()).map(([sourceName, items]) => {
      const total = items.length;
      const bullish = items.filter((i) => i.sentiment === 'BULLISH').length;
      const bearish = items.filter((i) => i.sentiment === 'BEARISH').length;
      const other = total - bullish - bearish;
      const avgConfidence =
        total > 0 ? Math.round(items.reduce((acc, i) => acc + i.confidence, 0) / total) : 0;
      const dualAgreeCount = items.filter((i) => i.consensusStatus === 'DUAL_AGREE').length;

      return {
        sourceName,
        total,
        bullish,
        bearish,
        other,
        avgConfidence,
        dualAgreeCount,
      };
    });
  }, [allArticles]);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      {/* Table 1: Source & Bias Comparison Table */}
      {sourceRows.length > 0 && (
        <section
          aria-label="Source sentiment comparison table"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-[#081021]">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Source &amp; Signal Comparison Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live Bullish vs Bearish ratio and Dual-AI agreement across loaded feeds
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
              {allArticles.length} total signals
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                  <th className="px-5 py-3 font-semibold">Source Feed</th>
                  <th className="px-4 py-3 text-right font-semibold">Posts</th>
                  <th className="px-4 py-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">Bullish</th>
                  <th className="px-4 py-3 text-right font-semibold text-rose-700 dark:text-rose-400">Bearish</th>
                  <th className="px-4 py-3 text-right font-semibold text-amber-700 dark:text-amber-400">Mixed / Neutral</th>
                  <th className="px-4 py-3 text-right font-semibold">Avg Confidence</th>
                  <th className="px-5 py-3 font-semibold">Bullish vs Bearish Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {sourceRows.map((row) => {
                  const bullPct = row.total > 0 ? Math.round((row.bullish / row.total) * 100) : 0;
                  const bearPct = row.total > 0 ? Math.round((row.bearish / row.total) * 100) : 0;
                  const otherPct = Math.max(0, 100 - bullPct - bearPct);
                  const netLabel =
                    row.bullish > row.bearish
                      ? 'Net Bullish'
                      : row.bearish > row.bullish
                        ? 'Net Bearish'
                        : 'Balanced';

                  return (
                    <tr key={row.sourceName} className="hover:bg-blue-50/30 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white">
                        {row.sourceName}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        {row.total}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {row.bullish} ({bullPct}%)
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                        {row.bearish} ({bearPct}%)
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-amber-700 dark:text-amber-400 tabular-nums">
                        {row.other}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-blue-700 dark:text-sky-400 tabular-nums">
                        {row.avgConfidence}%
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 flex shrink-0">
                            <div className="bg-emerald-500" style={{ width: `${bullPct}%` }} />
                            <div className="bg-amber-400" style={{ width: `${otherPct}%` }} />
                            <div className="bg-rose-500" style={{ width: `${bearPct}%` }} />
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                              row.bullish > row.bearish
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.bearish > row.bullish
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {row.bullish > row.bearish && <TrendingUp className="h-3.5 w-3.5" />}
                            {row.bearish > row.bullish && <TrendingDown className="h-3.5 w-3.5" />}
                            <span>{netLabel}</span>
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Table 2: Full Article-by-Article Signal & Dual-AI Comparison Matrix */}
      <section
        aria-label="Detailed news and Dual-AI comparison table"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-[#081021]">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              News Sentiment &amp; Dual-AI Comparison Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare Gemini vs DeepSeek verdicts side-by-side. Click any row to inspect full Sinhala/English breakdown.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Search table (BTC, Fed, ETF)..."
                aria-label="Search comparison table"
                className="h-8 w-56 rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#0C1528] dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-[#0C1528]">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <label htmlFor="table-sort-select" className="sr-only">
                Sort comparison table
              </label>
              <select
                id="table-sort-select"
                value={sortMode}
                onChange={(e) => onChangeSort(e.target.value as SortMode)}
                className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="LATEST" className="dark:bg-slate-900">Latest First</option>
                <option value="CONFIDENCE" className="dark:bg-slate-900">Highest Confidence</option>
                <option value="BULLISH_FIRST" className="dark:bg-slate-900">Bullish First</option>
                <option value="BEARISH_FIRST" className="dark:bg-slate-900">Bearish First</option>
              </select>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              No matching signals in comparison table
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Clear your search filter or sync the source feed to populate the comparison matrix.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Headline &amp; Source</th>
                  <th className="px-4 py-3 font-semibold">Final Verdict</th>
                  <th className="px-4 py-3 font-semibold text-sky-800 bg-sky-50/60 dark:text-sky-300 dark:bg-sky-950/30">Gemini AI</th>
                  <th className="px-4 py-3 font-semibold text-indigo-800 bg-indigo-50/60 dark:text-indigo-300 dark:bg-indigo-950/30">DeepSeek AI</th>
                  <th className="px-4 py-3 font-semibold">Consensus</th>
                  <th className="px-4 py-3 font-semibold">Impact &amp; Assets</th>
                  <th className="px-4 py-3 text-right font-semibold">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {articles.map((article) => {
                  const isSelected = article.id === selectedId;
                  const gemini = getVerdictByProvider(article.modelVerdicts, 'Gemini');
                  const deepseek = getVerdictByProvider(article.modelVerdicts, 'DeepSeek');
                  const summaryPreview =
                    languageMode === 'SI_EN' && article.summarySi
                      ? article.summarySi
                      : article.summaryEn;

                  return (
                    <tr
                      key={article.id}
                      onClick={() => onSelectArticle(article)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="px-4 py-3.5 align-top whitespace-nowrap font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        <div>{formatShortDate(article.publishedAt)}</div>
                        {article.isNew && (
                          <div className="mt-0.5 font-sans text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Incoming New
                          </div>
                        )}
                      </td>

                      <td className="max-w-sm px-4 py-3.5 align-top">
                        <div className="font-display text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                          {article.title}
                        </div>
                        {article.headlineEn && article.headlineEn !== article.title && (
                          <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 line-clamp-1">
                            {article.headlineEn}
                          </div>
                        )}
                        <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                          {summaryPreview}
                        </div>
                        <div className="mt-1 text-[11px] font-medium text-blue-700 dark:text-sky-400">
                          {article.sourceName}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <SentimentBadge sentiment={article.sentiment} confidence={article.confidence} />
                      </td>

                      <td className="px-4 py-3.5 align-top whitespace-nowrap bg-sky-50/25 dark:bg-sky-950/15">
                        {gemini ? (
                          <SentimentBadge sentiment={gemini.sentiment} confidence={gemini.confidence} />
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top whitespace-nowrap bg-indigo-50/25 dark:bg-indigo-950/15">
                        {deepseek ? (
                          <SentimentBadge sentiment={deepseek.sentiment} confidence={deepseek.confidence} />
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenDeepSeekLogin();
                            }}
                            className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline dark:text-indigo-300 cursor-pointer"
                          >
                            <Cpu className="h-3 w-3" aria-hidden="true" />
                            <span>Connect DeepSeek</span>
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        {article.consensusStatus === 'DUAL_AGREE' ? (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Dual-AI Agree</span>
                        ) : article.consensusStatus === 'DUAL_DIVERGE' ? (
                          <span className="font-semibold text-amber-700 dark:text-amber-400">Divergent</span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">Gemini Only</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div
                          className={`font-semibold ${
                            article.impact === 'HIGH'
                              ? 'text-rose-700 dark:text-rose-400'
                              : article.impact === 'MEDIUM'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {article.impact} Impact
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {article.assets.slice(0, 3).join(' · ') || 'Macro'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Open original article: ${article.title}`}
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-sky-400"
                        >
                          <span>Source</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
