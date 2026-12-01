import { ArrowUpDown, ChevronDown, Search } from 'lucide-react';
import type { AnalyzedArticle } from '../types';
import { SentimentBadge } from './SentimentBadge';
import type { LanguageMode } from './SiteControlBar';
import type { NavFilter } from './TopBar';

export type SortMode = 'LATEST' | 'CONFIDENCE' | 'BULLISH_FIRST' | 'BEARISH_FIRST';

interface NewsFeedListProps {
  articles: AnalyzedArticle[];
  selectedId: string | null;
  onSelectArticle: (article: AnalyzedArticle) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  sortMode: SortMode;
  onChangeSort: (mode: SortMode) => void;
  activeNav: NavFilter;
  onSelectNav: (nav: NavFilter) => void;
  languageMode: LanguageMode;
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  onSyncNow: () => void;
}

function formatDateLabel(iso: string | null): string {
  if (!iso) return 'Archive Post';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Archive Post';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function NewsFeedList({
  articles,
  selectedId,
  onSelectArticle,
  searchQuery,
  onChangeSearch,
  sortMode,
  onChangeSort,
  activeNav,
  onSelectNav,
  languageMode,
  isLoading,
  isLoadingMore,
  hasMore,
  onLoadMore,
  onSyncNow,
}: NewsFeedListProps) {
  return (
    <div className="flex flex-col border-b border-slate-200 bg-white lg:border-b-0 lg:border-r dark:border-slate-800 dark:bg-[#0C1528]">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/50 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-[#081021]">
        <div className="flex items-center gap-2 md:hidden" role="group" aria-label="Mobile signal filter">
          {(['ALL', 'INCOMING', 'BULLISH', 'BEARISH'] as NavFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onSelectNav(key)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === key
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {key === 'ALL'
                ? 'All'
                : key === 'INCOMING'
                  ? 'Incoming'
                  : key === 'BULLISH'
                    ? 'Bullish'
                    : 'Bearish'}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Filter by asset, title, or keyword (BTC, ETF, Fed)..."
              aria-label="Filter analyzed news"
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-[#0C1528] dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 shrink-0 dark:border-slate-700 dark:bg-[#0C1528]">
            <ArrowUpDown className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" aria-hidden="true" />
            <label htmlFor="sort-feed-select" className="sr-only">
              Sort posts
            </label>
            <select
              id="sort-feed-select"
              value={sortMode}
              onChange={(e) => onChangeSort(e.target.value as SortMode)}
              className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="LATEST" className="dark:bg-slate-900">Latest First</option>
              <option value="CONFIDENCE" className="dark:bg-slate-900">Highest Confidence</option>
              <option value="BULLISH_FIRST" className="dark:bg-slate-900">Bullish First</option>
              <option value="BEARISH_FIRST" className="dark:bg-slate-900">Bearish First</option>
            </select>
          </div>
        </div>
      </div>

      {/* Feed Content */}
      {isLoading ? (
        <div className="divide-y divide-slate-200 dark:divide-slate-800" aria-busy="true" aria-label="Loading market news">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-4">
                <div className="h-5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-28 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
              <div className="mt-3 h-5 w-11/12 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2 h-4 w-4/5 rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No matching signals found
          </p>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {activeNav === 'INCOMING'
              ? 'No brand-new posts have arrived since your last sync. Click Sync Feed to re-check the site.'
              : 'Adjust your filter or sync the site to fetch and analyze the latest posts.'}
          </p>
          <button
            type="button"
            onClick={onSyncNow}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 cursor-pointer"
          >
            Check Site Now
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800/80">
          {articles.map((article) => {
            const isSelected = article.id === selectedId;
            const displaySummary =
              languageMode === 'SI_EN' && article.summarySi
                ? article.summarySi
                : article.summaryEn;

            const barColor =
              article.sentiment === 'BULLISH'
                ? 'bg-emerald-500'
                : article.sentiment === 'BEARISH'
                  ? 'bg-rose-500'
                  : article.sentiment === 'MIXED'
                    ? 'bg-amber-500'
                    : 'bg-slate-400';

            return (
              <li key={article.id}>
                <button
                  type="button"
                  onClick={() => onSelectArticle(article)}
                  className={`w-full text-left px-4 py-4 sm:px-6 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'bg-blue-50/75 dark:bg-blue-950/35'
                      : 'bg-white hover:bg-slate-50 dark:bg-[#0C1528] dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SentimentBadge sentiment={article.sentiment} confidence={article.confidence} />
                      {article.isNew && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          Incoming New
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      <span className="max-w-[130px] truncate font-medium text-blue-700 dark:text-sky-400">
                        {article.sourceName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateLabel(article.publishedAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{article.impact.toLowerCase()} impact</span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 font-display text-base font-semibold leading-snug text-slate-900 dark:text-white">
                    {article.title}
                  </h3>

                  {article.headlineEn && article.headlineEn !== article.title && (
                    <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {article.headlineEn}
                    </p>
                  )}

                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {displaySummary}
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" aria-hidden="true">
                      <div
                        className={`h-full ${barColor}`}
                        style={{ width: `${Math.min(100, Math.max(10, article.confidence))}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {article.assets.map((asset, idx) => (
                        <span key={asset} className="inline-flex items-center gap-2">
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <span>{asset}</span>
                        </span>
                      ))}
                      {article.consensusStatus === 'DUAL_AGREE' && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-sans font-semibold">
                          · Gemini + DeepSeek Agree
                        </span>
                      )}
                      {article.consensusStatus === 'DUAL_DIVERGE' && (
                        <span className="text-amber-700 dark:text-amber-400 font-sans font-semibold">
                          · Gemini vs DeepSeek Diverge
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && !isLoading && (
        <div className="border-t border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100/70 disabled:opacity-60 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-900/50 cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
            <span>{isLoadingMore ? 'Loading archive page...' : 'Load Older Archive Posts'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
