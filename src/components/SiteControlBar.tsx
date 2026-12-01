import { Clock, Columns2, Cpu, Globe, KeyRound, Languages, Sparkles, Table2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { AiEngineStatus } from '../types';
import type { DeepSeekSessionInfo } from './DeepSeekLoginModal';
import type { SiteSessionInfo } from './SiteLoginModal';

export type WatchInterval = 0 | 60000 | 300000;
export type LanguageMode = 'SI_EN' | 'EN';
export type SourcePreset = 'SL_TRADING' | 'TRADING_ECONOMICS_CRYPTO' | 'COMBINED' | 'CUSTOM';
export type ViewMode = 'SPLIT' | 'TABLE';

interface SiteControlBarProps {
  sourcePreset: SourcePreset;
  onSelectPreset: (preset: SourcePreset) => void;
  siteUrl: string;
  onSubmitSiteUrl: (url: string) => void;
  watchInterval: WatchInterval;
  onChangeWatchInterval: (interval: WatchInterval) => void;
  languageMode: LanguageMode;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  lastSyncedAt: string | null;
  isLoading: boolean;
  onOpenCustomAnalyzer: () => void;
  siteSession: SiteSessionInfo | null;
  onOpenSiteLogin: () => void;
  deepSeekSession: DeepSeekSessionInfo | null;
  aiStatus: AiEngineStatus | null;
  onOpenDeepSeekLogin: () => void;
}

const PRESET_TABS: { key: SourcePreset; label: string }[] = [
  { key: 'SL_TRADING', label: 'SL Trading Academy' },
  { key: 'TRADING_ECONOMICS_CRYPTO', label: 'TradingEconomics (Crypto)' },
  { key: 'COMBINED', label: 'Combined Feed' },
];

export function SiteControlBar({
  sourcePreset,
  onSelectPreset,
  siteUrl,
  onSubmitSiteUrl,
  watchInterval,
  onChangeWatchInterval,
  languageMode,
  onChangeLanguageMode,
  viewMode,
  onChangeViewMode,
  lastSyncedAt,
  isLoading,
  onOpenCustomAnalyzer,
  siteSession,
  onOpenSiteLogin,
  deepSeekSession,
  aiStatus,
  onOpenDeepSeekLogin,
}: SiteControlBarProps) {
  const [draftUrl, setDraftUrl] = useState(siteUrl);

  useEffect(() => {
    setDraftUrl(siteUrl);
  }, [siteUrl]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftUrl.trim();
    if (cleaned) {
      onSubmitSiteUrl(cleaned);
    }
  };

  const deepSeekActive = Boolean(
    aiStatus?.deepseekConfiguredViaEnv || aiStatus?.deepseekSessionConnected || deepSeekSession
  );

  return (
    <section
      aria-label="Site source controls"
      className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]"
    >
      <div className="flex flex-col gap-3 px-4 py-4 sm:px-6">
        {/* Row 1: Source Presets + Custom URL */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 w-fit dark:border-slate-800 dark:bg-[#081021]"
            role="group"
            aria-label="News source presets"
          >
            {PRESET_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                disabled={isLoading}
                onClick={() => onSelectPreset(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sourcePreset === tab.key
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:max-w-xl"
          >
            <label htmlFor="target-site-url" className="sr-only">
              Target website or archive URL
            </label>
            <div className="relative flex-1">
              <Globe
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-600/70 dark:text-sky-400"
                aria-hidden="true"
              />
              <input
                id="target-site-url"
                type="url"
                required
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="https://www.sltradingacademy.com/archive"
                className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-900 transition-colors hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Load URL
            </button>
          </form>
        </div>

        {/* Row 2: View Switcher, Polling, Language, Auth & AI Connections */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-800 dark:bg-[#081021]"
              role="group"
              aria-label="Workspace layout view"
            >
              <button
                type="button"
                onClick={() => onChangeViewMode('SPLIT')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'SPLIT'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Split Feed</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('TABLE')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'TABLE'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Comparison Table</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800 dark:bg-[#081021]">
              <Clock className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <label htmlFor="auto-watch-select" className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                Auto-check:
              </label>
              <select
                id="auto-watch-select"
                value={watchInterval}
                onChange={(e) => onChangeWatchInterval(Number(e.target.value) as WatchInterval)}
                className="bg-transparent text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
              >
                <option value={0} className="dark:bg-slate-900">Manual</option>
                <option value={60000} className="dark:bg-slate-900">Every 1m</option>
                <option value={300000} className="dark:bg-slate-900">Every 5m</option>
              </select>
            </div>

            <div
              className="flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-800 dark:bg-[#081021]"
              role="group"
              aria-label="Summary language"
            >
              <button
                type="button"
                onClick={() => onChangeLanguageMode('SI_EN')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  languageMode === 'SI_EN'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Languages className="h-3 w-3" aria-hidden="true" />
                <span>සිංහල + EN</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguageMode('EN')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  languageMode === 'EN'
                    ? 'bg-white text-blue-700 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            {lastSyncedAt && (
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                Synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSiteLogin}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                siteSession
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[140px] truncate">
                {siteSession ? siteSession.email : 'Subscribe / Login'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenDeepSeekLogin}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                deepSeekActive
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">
                {deepSeekActive ? 'DeepSeek: Active' : 'DeepSeek AI'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCustomAnalyzer}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/60 px-3 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100/70 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-900/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-sky-400" aria-hidden="true" />
              <span>Analyze Snippet</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
