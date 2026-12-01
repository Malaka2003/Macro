import { CheckCircle2, Cpu, KeyRound, Languages, Moon, Sun } from 'lucide-react';
import type { DeepSeekSessionInfo } from '../components/DeepSeekLoginModal';
import type { LanguageMode, WatchInterval } from '../components/SiteControlBar';
import type { SiteSessionInfo } from '../components/SiteLoginModal';
import type { AiEngineStatus } from '../types';

interface SettingsPageProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  languageMode: LanguageMode;
  onChangeLanguageMode: (m: LanguageMode) => void;
  watchInterval: WatchInterval;
  onChangeWatchInterval: (w: WatchInterval) => void;
  siteSession: SiteSessionInfo | null;
  onOpenSiteLogin: () => void;
  deepSeekSession: DeepSeekSessionInfo | null;
  aiStatus: AiEngineStatus | null;
  onOpenDeepSeekLogin: () => void;
}

export function SettingsPage({
  theme,
  onToggleTheme,
  languageMode,
  onChangeLanguageMode,
  watchInterval,
  onChangeWatchInterval,
  siteSession,
  onOpenSiteLogin,
  deepSeekSession,
  aiStatus,
  onOpenDeepSeekLogin,
}: SettingsPageProps) {
  const deepSeekActive = Boolean(
    aiStatus?.deepseekConfiguredViaEnv || aiStatus?.deepseekSessionConnected || deepSeekSession
  );

  return (
    <div className="space-y-5 p-4 sm:p-6 max-w-4xl">
      <div>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          Terminal Settings &amp; Connections
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Customize theme, Sinhala/English signal summaries, auto-check frequency, and connected site/AI sessions
        </p>
      </div>

      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0C1528]">
        {/* Theme */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">Terminal Appearance</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between Dark Navy Terminal and Light Institutional mode
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
          >
            {theme === 'dark' ? <Moon className="h-4 w-4 text-sky-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
            <span>{theme === 'dark' ? 'Dark Navy (Active)' : 'Light Mode (Active)'}</span>
          </button>
        </div>

        {/* Language */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">AI Summary Language</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Show bilingual Sinhala + English verdicts or English only
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-[#081021]">
            <button
              type="button"
              onClick={() => onChangeLanguageMode('SI_EN')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                languageMode === 'SI_EN'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span>සිංහල + EN</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguageMode('EN')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                languageMode === 'EN'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Auto-check interval */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">Incoming News Polling</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Automatically check SL Trading Academy &amp; TradingEconomics for new signals
            </div>
          </div>
          <select
            value={watchInterval}
            onChange={(e) => onChangeWatchInterval(Number(e.target.value) as WatchInterval)}
            className="h-9 rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white cursor-pointer"
          >
            <option value={0}>Manual Refresh Only</option>
            <option value={60000}>Every 1 Minute</option>
            <option value={300000}>Every 5 Minutes</option>
          </select>
        </div>

        {/* SL Trading Subscribe / Site Login */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Site Email Subscription &amp; Login
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {siteSession
                ? `Connected as ${siteSession.email} (${siteSession.connectedHost})`
                : 'Subscribe your email to SL Trading Academy for daily incoming news & auto-login'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSiteLogin}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {siteSession ? <CheckCircle2 className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            <span>{siteSession ? 'Manage Session' : 'Subscribe / Connect'}</span>
          </button>
        </div>

        {/* DeepSeek AI */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              DeepSeek Dual-AI Engine
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {deepSeekActive
                ? 'Active alongside Gemini for higher-accuracy Bullish/Bearish consensus'
                : 'Connect your DeepSeek Google Login session from chat.deepseek.com'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenDeepSeekLogin}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/50 bg-indigo-600/15 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-600/25 dark:text-indigo-300 cursor-pointer"
          >
            <Cpu className="h-4 w-4" />
            <span>{deepSeekActive ? 'DeepSeek Active' : 'Connect DeepSeek'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
