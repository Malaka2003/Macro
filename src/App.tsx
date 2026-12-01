import { AlertCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DeepSeekLoginModal,
  type DeepSeekSessionInfo,
} from './components/DeepSeekLoginModal';
import { type SortMode } from './components/NewsFeedList';
import { QuickAnalyzeModal } from './components/QuickAnalyzeModal';
import {
  type LanguageMode,
  type SourcePreset,
  type ViewMode,
  type WatchInterval,
} from './components/SiteControlBar';
import { SiteLoginModal, type SiteSessionInfo } from './components/SiteLoginModal';
import { TerminalHeader } from './components/TerminalHeader';
import { TerminalSidebar } from './components/TerminalSidebar';
import { type NavFilter } from './components/TopBar';
import { AlertsPage, computeLiveAlerts } from './pages/AlertsPage';
import { CorrelationsPage } from './pages/CorrelationsPage';
import { CryptoMarketPage } from './pages/CryptoMarketPage';
import { DashboardPage } from './pages/DashboardPage';
import { EconomicCalendarPage } from './pages/EconomicCalendarPage';
import { GlobalLiquidityPage } from './pages/GlobalLiquidityPage';
import { MacroDataPage } from './pages/MacroDataPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignalsNewsPage } from './pages/SignalsNewsPage';
import { WatchlistPage } from './pages/WatchlistPage';
import type {
  AiEngineStatus,
  AnalyzedArticle,
  MacroDashboardResponse,
  NavSection,
  SiteFeedResponse,
} from './types';

const SL_TRADING_URL = 'https://www.sltradingacademy.com/archive';
const TRADING_ECONOMICS_URL = 'https://tradingeconomics.com/news';
const SEEN_STORAGE_KEY = 'marketpulse_seen_urls_v1';
const THEME_STORAGE_KEY = 'macrovault_theme_v1';
const WATCHLIST_STORAGE_KEY = 'macrovault_watchlist_v1';
const DEFAULT_WATCHLIST = ['bitcoin', 'ethereum', 'solana'];

function readInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function readInitialWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_WATCHLIST;
}

function readSeenUrls(scopeKey: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string[]>;
    const list = map[scopeKey];
    return Array.isArray(list) ? new Set(list) : null;
  } catch {
    return null;
  }
}

function saveSeenUrls(scopeKey: string, urls: string[]): void {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
    const existing = new Set(map[scopeKey] || []);
    for (const u of urls) existing.add(u);
    map[scopeKey] = Array.from(existing).slice(-160);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function isWithinLast24Hours(iso: string | null): boolean {
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 24 * 60 * 60 * 1000;
}

export default function App() {
  // Terminal Shell & Macro State
  const [activeSection, setActiveSection] = useState<NavSection>('DASHBOARD');
  const [theme, setTheme] = useState<'dark' | 'light'>(readInitialTheme);
  const [watchlistIds, setWatchlistIds] = useState<string[]>(readInitialWatchlist);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [macroData, setMacroData] = useState<MacroDashboardResponse | null>(null);
  const [isMacroLoading, setIsMacroLoading] = useState(true);
  const [isMacroRefreshing, setIsMacroRefreshing] = useState(false);
  const [macroError, setMacroError] = useState<string | null>(null);

  // News & Dual-AI Signals Desk State
  const [sourcePreset, setSourcePreset] = useState<SourcePreset>('SL_TRADING');
  const [siteUrl, setSiteUrl] = useState(SL_TRADING_URL);
  const [siteTitle, setSiteTitle] = useState('SL Trading Academy');
  const [articles, setArticles] = useState<AnalyzedArticle[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [activeNav, setActiveNav] = useState<NavFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('LATEST');
  const [watchInterval, setWatchInterval] = useState<WatchInterval>(0);
  const [languageMode, setLanguageMode] = useState<LanguageMode>('SI_EN');
  const [viewMode, setViewMode] = useState<ViewMode>('SPLIT');

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [isSiteLoginOpen, setIsSiteLoginOpen] = useState(false);
  const [isDeepSeekLoginOpen, setIsDeepSeekLoginOpen] = useState(false);

  const [siteSession, setSiteSession] = useState<SiteSessionInfo | null>(null);
  const [deepSeekSession, setDeepSeekSession] = useState<DeepSeekSessionInfo | null>(null);
  const [aiStatus, setAiStatus] = useState<AiEngineStatus | null>(null);

  const knownSessionUrlsRef = useRef<Set<string>>(new Set());

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist watchlist
  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(watchlistIds));
    } catch {
      // ignore storage errors
    }
  }, [watchlistIds]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleWatchlist = (coinId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(coinId) ? prev.filter((id) => id !== coinId) : [...prev, coinId]
    );
  };

  const handleSelectSection = (sec: NavSection) => {
    setActiveSection(sec);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fetchMacroOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsMacroRefreshing(true);
    } else {
      setIsMacroLoading(true);
    }
    setMacroError(null);

    try {
      const url = isRefresh ? '/api/macro/overview?refresh=1' : '/api/macro/overview';
      const res = await fetch(url);
      const data = (await res.json()) as MacroDashboardResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch macro and crypto market overview.');
      }
      setMacroData(data);
    } catch (err) {
      setMacroError(err instanceof Error ? err.message : 'Unable to load macro dashboard data.');
    } finally {
      setIsMacroLoading(false);
      setIsMacroRefreshing(false);
    }
  }, []);

  const fetchSiteFeed = useCallback(
    async (
      targetPreset: SourcePreset,
      targetUrl: string,
      targetPage: number,
      opts: {
        append?: boolean;
        forceRefresh?: boolean;
        silent?: boolean;
        tokenOverride?: string | null;
        dsTokenOverride?: string | null;
      } = {}
    ) => {
      const {
        append = false,
        forceRefresh = false,
        silent = false,
        tokenOverride,
        dsTokenOverride,
      } = opts;
      const activeToken = tokenOverride !== undefined ? tokenOverride : siteSession?.token || null;
      const activeDsToken =
        dsTokenOverride !== undefined ? dsTokenOverride : deepSeekSession?.token || null;

      if (append) {
        setIsLoadingMore(true);
      } else if (silent) {
        setIsSyncing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (activeToken) {
          headers.Authorization = `Bearer ${activeToken}`;
        }
        if (activeDsToken) {
          headers['X-DeepSeek-Session'] = `Bearer ${activeDsToken}`;
        }

        const res = await fetch('/api/feed', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sourcePreset: targetPreset,
            siteUrl: targetUrl,
            page: targetPage,
            forceRefresh,
          }),
        });

        const data = (await res.json()) as SiteFeedResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to fetch and analyze target site.');
        }

        const scopeKey = `${targetPreset}::${data.siteUrl}`;
        const storedSeen = readSeenUrls(scopeKey);
        const incomingAnnotated = data.articles.map((item) => {
          let isNew = false;
          if (knownSessionUrlsRef.current.size > 0) {
            isNew = !knownSessionUrlsRef.current.has(item.url) || Boolean(item.isNew);
          } else if (storedSeen) {
            isNew = !storedSeen.has(item.url) || isWithinLast24Hours(item.publishedAt);
          } else {
            isNew = isWithinLast24Hours(item.publishedAt);
          }
          return { ...item, isNew };
        });

        for (const item of incomingAnnotated) {
          knownSessionUrlsRef.current.add(item.url);
        }
        saveSeenUrls(
          scopeKey,
          incomingAnnotated.map((a) => a.url)
        );

        setSiteTitle(data.siteTitle);
        setHasMore(data.hasMore);
        setLastSyncedAt(data.fetchedAt);
        setPage(targetPage);
        if (data.aiStatus) {
          setAiStatus(data.aiStatus);
        }

        if (append) {
          setArticles((prev) => {
            const existingUrls = new Set(prev.map((a) => a.url));
            const uniqueNew = incomingAnnotated.filter((a) => !existingUrls.has(a.url));
            return [...prev, ...uniqueNew];
          });
        } else if (silent) {
          setArticles((prev) => {
            const byUrl = new Map(prev.map((a) => [a.url, a]));
            const merged: AnalyzedArticle[] = [];
            for (const fresh of incomingAnnotated) {
              const old = byUrl.get(fresh.url);
              merged.push(old ? { ...fresh, isNew: old.isNew } : { ...fresh, isNew: true });
            }
            for (const old of prev) {
              if (!incomingAnnotated.some((f) => f.url === old.url)) {
                merged.push(old);
              }
            }
            return merged;
          });
        } else {
          setArticles(incomingAnnotated);
          if (incomingAnnotated.length > 0) {
            setSelectedId(incomingAnnotated[0].id);
          } else {
            setSelectedId(null);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load site data.');
      } finally {
        setIsLoading(false);
        setIsSyncing(false);
        setIsLoadingMore(false);
      }
    },
    [siteSession, deepSeekSession]
  );

  // Initial fetches on mount
  useEffect(() => {
    fetchMacroOverview(false);

    fetch('/api/ai-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s) setAiStatus(s as AiEngineStatus);
      })
      .catch(() => {});

    fetchSiteFeed('SL_TRADING', SL_TRADING_URL, 1, {
      tokenOverride: null,
      dsTokenOverride: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-watch interval for incoming news
  useEffect(() => {
    if (!watchInterval) return;
    const timer = window.setInterval(() => {
      fetchSiteFeed(sourcePreset, siteUrl, 1, { forceRefresh: true, silent: true });
    }, watchInterval);
    return () => window.clearInterval(timer);
  }, [watchInterval, sourcePreset, siteUrl, fetchSiteFeed]);

  const handleSelectPreset = (preset: SourcePreset) => {
    knownSessionUrlsRef.current.clear();
    setSourcePreset(preset);
    setActiveNav('ALL');
    const nextUrl =
      preset === 'TRADING_ECONOMICS_CRYPTO'
        ? TRADING_ECONOMICS_URL
        : SL_TRADING_URL;
    setSiteUrl(nextUrl);
    fetchSiteFeed(preset, nextUrl, 1, { forceRefresh: false });
  };

  const handleSubmitSiteUrl = (newUrl: string) => {
    knownSessionUrlsRef.current.clear();
    const nextPreset: SourcePreset = newUrl.toLowerCase().includes('tradingeconomics.com')
      ? 'TRADING_ECONOMICS_CRYPTO'
      : newUrl === SL_TRADING_URL
        ? 'SL_TRADING'
        : 'CUSTOM';
    setSourcePreset(nextPreset);
    setSiteUrl(newUrl);
    setActiveNav('ALL');
    fetchSiteFeed(nextPreset, newUrl, 1, { forceRefresh: false });
  };

  const handleSyncNow = () => {
    fetchSiteFeed(sourcePreset, siteUrl, 1, {
      forceRefresh: true,
      silent: articles.length > 0,
    });
  };

  const handleLoadMore = () => {
    fetchSiteFeed(sourcePreset, siteUrl, page + 1, { append: true });
  };

  const handleSessionConnected = (session: SiteSessionInfo) => {
    setSiteSession(session);
    fetchSiteFeed(sourcePreset, siteUrl, 1, {
      forceRefresh: true,
      silent: articles.length > 0,
      tokenOverride: session.token,
    });
  };

  const handleSessionDisconnected = () => {
    setSiteSession(null);
    fetchSiteFeed(sourcePreset, siteUrl, 1, {
      forceRefresh: false,
      silent: articles.length > 0,
      tokenOverride: null,
    });
  };

  const handleDeepSeekConnected = (session: DeepSeekSessionInfo) => {
    setDeepSeekSession(session);
    fetchSiteFeed(sourcePreset, siteUrl, 1, {
      forceRefresh: true,
      silent: articles.length > 0,
      dsTokenOverride: session.token,
    });
  };

  const handleDeepSeekDisconnected = () => {
    setDeepSeekSession(null);
    fetchSiteFeed(sourcePreset, siteUrl, 1, {
      forceRefresh: false,
      silent: articles.length > 0,
      dsTokenOverride: null,
    });
  };

  const incomingCount = useMemo(
    () => articles.filter((a) => a.isNew).length,
    [articles]
  );

  const effectiveSignalSearch = useMemo(() => {
    return (searchQuery || globalSearch).trim().toLowerCase();
  }, [searchQuery, globalSearch]);

  const filteredArticles = useMemo(() => {
    const q = effectiveSignalSearch;

    const list = articles.filter((item) => {
      if (activeNav === 'INCOMING' && !item.isNew) return false;
      if (activeNav === 'BULLISH' && item.sentiment !== 'BULLISH') return false;
      if (activeNav === 'BEARISH' && item.sentiment !== 'BEARISH') return false;

      if (!q) return true;
      const haystack = [
        item.sourceName,
        item.title,
        item.headlineEn,
        item.summaryEn,
        item.summarySi,
        ...item.assets,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sortMode === 'CONFIDENCE') {
      sorted.sort((a, b) => b.confidence - a.confidence);
    } else if (sortMode === 'BULLISH_FIRST') {
      const rank = { BULLISH: 0, MIXED: 1, NEUTRAL: 2, BEARISH: 3 };
      sorted.sort((a, b) => rank[a.sentiment] - rank[b.sentiment] || b.confidence - a.confidence);
    } else if (sortMode === 'BEARISH_FIRST') {
      const rank = { BEARISH: 0, MIXED: 1, NEUTRAL: 2, BULLISH: 3 };
      sorted.sort((a, b) => rank[a.sentiment] - rank[b.sentiment] || b.confidence - a.confidence);
    } else {
      sorted.sort((a, b) => {
        const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return tb - ta;
      });
    }
    return sorted;
  }, [articles, activeNav, effectiveSignalSearch, sortMode]);

  const selectedArticle = useMemo(() => {
    if (filteredArticles.length === 0) return null;
    return filteredArticles.find((a) => a.id === selectedId) || filteredArticles[0];
  }, [filteredArticles, selectedId]);

  const liveAlerts = useMemo(
    () => computeLiveAlerts(macroData, articles),
    [macroData, articles]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#060B17] dark:text-slate-100">
      <TerminalHeader
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        searchQuery={globalSearch}
        onChangeSearch={setGlobalSearch}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        alertCount={liveAlerts.length}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
      />

      <div className="mx-auto flex max-w-[1600px]">
        <TerminalSidebar
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          alertCount={liveAlerts.length}
          watchlistCount={watchlistIds.length}
          incomingSignalsCount={incomingCount}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0">
          {macroError && activeSection !== 'SIGNALS' && activeSection !== 'SETTINGS' && (
            <div className="mx-4 mt-4 sm:mx-6 flex items-center justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{macroError}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchMacroOverview(true)}
                className="rounded-md border border-rose-300 bg-white px-3 py-1 font-semibold text-rose-800 hover:bg-rose-50 dark:border-rose-700 dark:bg-rose-900/50 dark:text-rose-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {activeSection === 'DASHBOARD' && (
            <DashboardPage
              data={macroData}
              isLoading={isMacroLoading}
              isRefreshing={isMacroRefreshing}
              onRefresh={() => fetchMacroOverview(true)}
              theme={theme}
              onNavigate={handleSelectSection}
              watchlistIds={watchlistIds}
              onToggleWatchlist={handleToggleWatchlist}
              searchQuery={globalSearch}
            />
          )}

          {activeSection === 'CRYPTO' && (
            <CryptoMarketPage
              data={macroData}
              theme={theme}
              watchlistIds={watchlistIds}
              onToggleWatchlist={handleToggleWatchlist}
              searchQuery={globalSearch}
            />
          )}

          {activeSection === 'MACRO' && <MacroDataPage data={macroData} theme={theme} />}

          {activeSection === 'LIQUIDITY' && <GlobalLiquidityPage data={macroData} theme={theme} />}

          {activeSection === 'CORRELATIONS' && <CorrelationsPage data={macroData} theme={theme} />}

          {activeSection === 'CALENDAR' && <EconomicCalendarPage data={macroData} />}

          {activeSection === 'SIGNALS' && (
            <SignalsNewsPage
              sourcePreset={sourcePreset}
              onSelectPreset={handleSelectPreset}
              siteUrl={siteUrl}
              onSubmitSiteUrl={handleSubmitSiteUrl}
              siteTitle={siteTitle}
              watchInterval={watchInterval}
              onChangeWatchInterval={setWatchInterval}
              languageMode={languageMode}
              onChangeLanguageMode={setLanguageMode}
              viewMode={viewMode}
              onChangeViewMode={setViewMode}
              lastSyncedAt={lastSyncedAt}
              isLoading={isLoading}
              isSyncing={isSyncing}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              onSyncNow={handleSyncNow}
              onLoadMore={handleLoadMore}
              onOpenCustomAnalyzer={() => setIsCustomModalOpen(true)}
              siteSession={siteSession}
              onOpenSiteLogin={() => setIsSiteLoginOpen(true)}
              deepSeekSession={deepSeekSession}
              aiStatus={aiStatus}
              onOpenDeepSeekLogin={() => setIsDeepSeekLoginOpen(true)}
              articles={articles}
              filteredArticles={filteredArticles}
              selectedArticle={selectedArticle}
              onSelectArticle={(article) => setSelectedId(article.id)}
              searchQuery={searchQuery}
              onChangeSearch={setSearchQuery}
              sortMode={sortMode}
              onChangeSort={setSortMode}
              activeNav={activeNav}
              onSelectNav={setActiveNav}
              incomingCount={incomingCount}
              error={error}
            />
          )}

          {activeSection === 'WATCHLIST' && (
            <WatchlistPage
              data={macroData}
              watchlistIds={watchlistIds}
              onToggleWatchlist={handleToggleWatchlist}
              onNavigate={handleSelectSection}
            />
          )}

          {activeSection === 'ALERTS' && (
            <AlertsPage
              data={macroData}
              articles={articles}
              onNavigate={handleSelectSection}
            />
          )}

          {activeSection === 'SETTINGS' && (
            <SettingsPage
              theme={theme}
              onToggleTheme={handleToggleTheme}
              languageMode={languageMode}
              onChangeLanguageMode={setLanguageMode}
              watchInterval={watchInterval}
              onChangeWatchInterval={setWatchInterval}
              siteSession={siteSession}
              onOpenSiteLogin={() => setIsSiteLoginOpen(true)}
              deepSeekSession={deepSeekSession}
              aiStatus={aiStatus}
              onOpenDeepSeekLogin={() => setIsDeepSeekLoginOpen(true)}
            />
          )}
        </main>
      </div>

      <QuickAnalyzeModal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        sessionToken={siteSession?.token}
        deepSeekToken={deepSeekSession?.token}
      />

      <SiteLoginModal
        isOpen={isSiteLoginOpen}
        onClose={() => setIsSiteLoginOpen(false)}
        siteUrl={siteUrl}
        session={siteSession}
        onConnected={handleSessionConnected}
        onDisconnected={handleSessionDisconnected}
      />

      <DeepSeekLoginModal
        isOpen={isDeepSeekLoginOpen}
        onClose={() => setIsDeepSeekLoginOpen(false)}
        envConfigured={Boolean(aiStatus?.deepseekConfiguredViaEnv)}
        session={deepSeekSession}
        onConnected={handleDeepSeekConnected}
        onDisconnected={handleDeepSeekDisconnected}
      />
    </div>
  );
}
