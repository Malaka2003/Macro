import { AlertCircle, RefreshCw } from 'lucide-react';
import { ArticleInspector } from '../components/ArticleInspector';
import { ComparisonMatrix } from '../components/ComparisonMatrix';
import type { DeepSeekSessionInfo } from '../components/DeepSeekLoginModal';
import { NewsFeedList, type SortMode } from '../components/NewsFeedList';
import { SentimentSummaryStrip } from '../components/SentimentSummaryStrip';
import {
  SiteControlBar,
  type LanguageMode,
  type SourcePreset,
  type ViewMode,
  type WatchInterval,
} from '../components/SiteControlBar';
import type { SiteSessionInfo } from '../components/SiteLoginModal';
import type { NavFilter } from '../components/TopBar';
import type { AiEngineStatus, AnalyzedArticle } from '../types';

interface SignalsNewsPageProps {
  sourcePreset: SourcePreset;
  onSelectPreset: (preset: SourcePreset) => void;
  siteUrl: string;
  onSubmitSiteUrl: (url: string) => void;
  siteTitle: string;
  watchInterval: WatchInterval;
  onChangeWatchInterval: (interval: WatchInterval) => void;
  languageMode: LanguageMode;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  lastSyncedAt: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  onSyncNow: () => void;
  onLoadMore: () => void;
  onOpenCustomAnalyzer: () => void;
  siteSession: SiteSessionInfo | null;
  onOpenSiteLogin: () => void;
  deepSeekSession: DeepSeekSessionInfo | null;
  aiStatus: AiEngineStatus | null;
  onOpenDeepSeekLogin: () => void;
  articles: AnalyzedArticle[];
  filteredArticles: AnalyzedArticle[];
  selectedArticle: AnalyzedArticle | null;
  onSelectArticle: (article: AnalyzedArticle) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  sortMode: SortMode;
  onChangeSort: (mode: SortMode) => void;
  activeNav: NavFilter;
  onSelectNav: (nav: NavFilter) => void;
  incomingCount: number;
  error: string | null;
}

export function SignalsNewsPage({
  sourcePreset,
  onSelectPreset,
  siteUrl,
  onSubmitSiteUrl,
  siteTitle,
  watchInterval,
  onChangeWatchInterval,
  languageMode,
  onChangeLanguageMode,
  viewMode,
  onChangeViewMode,
  lastSyncedAt,
  isLoading,
  isSyncing,
  isLoadingMore,
  hasMore,
  onSyncNow,
  onLoadMore,
  onOpenCustomAnalyzer,
  siteSession,
  onOpenSiteLogin,
  deepSeekSession,
  aiStatus,
  onOpenDeepSeekLogin,
  articles,
  filteredArticles,
  selectedArticle,
  onSelectArticle,
  searchQuery,
  onChangeSearch,
  sortMode,
  onChangeSort,
  activeNav,
  onSelectNav,
  incomingCount,
  error,
}: SignalsNewsPageProps) {
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {/* Page Title & Signal Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Trading Signals &amp; Dual-AI News Intelligence
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live Bullish / Bearish analysis from SL Trading Academy &amp; TradingEconomics Crypto powered by Gemini + DeepSeek
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0C1528]">
            {(['ALL', 'INCOMING', 'BULLISH', 'BEARISH'] as NavFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSelectNav(key)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeNav === key
                    ? key === 'BULLISH'
                      ? 'bg-emerald-600 text-white'
                      : key === 'BEARISH'
                        ? 'bg-rose-600 text-white'
                        : 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {key === 'ALL'
                  ? 'All Signals'
                  : key === 'INCOMING'
                    ? `Incoming (${incomingCount})`
                    : key === 'BULLISH'
                      ? 'Bullish'
                      : 'Bearish'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing || isLoading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing || isLoading ? 'animate-spin' : ''}`} />
            <span>{isSyncing || isLoading ? 'Syncing...' : 'Sync Feed'}</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <SiteControlBar
          sourcePreset={sourcePreset}
          onSelectPreset={onSelectPreset}
          siteUrl={siteUrl}
          onSubmitSiteUrl={onSubmitSiteUrl}
          watchInterval={watchInterval}
          onChangeWatchInterval={onChangeWatchInterval}
          languageMode={languageMode}
          onChangeLanguageMode={onChangeLanguageMode}
          viewMode={viewMode}
          onChangeViewMode={onChangeViewMode}
          lastSyncedAt={lastSyncedAt}
          isLoading={isLoading || isSyncing}
          onOpenCustomAnalyzer={onOpenCustomAnalyzer}
          siteSession={siteSession}
          onOpenSiteLogin={onOpenSiteLogin}
          deepSeekSession={deepSeekSession}
          aiStatus={aiStatus}
          onOpenDeepSeekLogin={onOpenDeepSeekLogin}
        />

        <SentimentSummaryStrip
          articles={articles}
          incomingCount={incomingCount}
          siteTitle={siteTitle}
        />

        {error && (
          <div className="border-b border-rose-200 bg-rose-50 dark:border-rose-900/60 dark:bg-rose-950/40">
            <div className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onSyncNow}
                className="rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-50 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {viewMode === 'TABLE' ? (
          <div className="space-y-2 pb-6">
            <ComparisonMatrix
              articles={filteredArticles}
              allArticles={articles}
              selectedId={selectedArticle?.id || null}
              onSelectArticle={onSelectArticle}
              searchQuery={searchQuery}
              onChangeSearch={onChangeSearch}
              sortMode={sortMode}
              onChangeSort={onChangeSort}
              languageMode={languageMode}
              onOpenDeepSeekLogin={onOpenDeepSeekLogin}
              isLoading={isLoading}
            />
            {selectedArticle && (
              <div className="px-4 sm:px-6">
                <ArticleInspector
                  article={selectedArticle}
                  languageMode={languageMode}
                  embedded
                />
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
            <NewsFeedList
              articles={filteredArticles}
              selectedId={selectedArticle?.id || null}
              onSelectArticle={onSelectArticle}
              searchQuery={searchQuery}
              onChangeSearch={onChangeSearch}
              sortMode={sortMode}
              onChangeSort={onChangeSort}
              activeNav={activeNav}
              onSelectNav={onSelectNav}
              languageMode={languageMode}
              isLoading={isLoading}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              onLoadMore={onLoadMore}
              onSyncNow={onSyncNow}
            />

            <ArticleInspector article={selectedArticle} languageMode={languageMode} />
          </div>
        )}
      </div>
    </div>
  );
}
