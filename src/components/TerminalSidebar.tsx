import {
  Activity,
  Bell,
  Bitcoin,
  Calendar,
  Droplets,
  GitCompareArrows,
  Globe2,
  LayoutDashboard,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react';
import type { NavSection } from '../types';

interface TerminalSidebarProps {
  activeSection: NavSection;
  onSelectSection: (sec: NavSection) => void;
  alertCount: number;
  watchlistCount: number;
  incomingSignalsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const SIDEBAR_ITEMS: {
  key: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
  badgeType?: 'ALERTS' | 'WATCHLIST' | 'SIGNALS';
}[] = [
  { key: 'DASHBOARD', label: 'Overview Dashboard', Icon: LayoutDashboard },
  { key: 'CRYPTO', label: 'Crypto Intelligence', Icon: Bitcoin },
  { key: 'MACRO', label: 'Macroeconomics', Icon: Globe2 },
  { key: 'LIQUIDITY', label: 'Global Liquidity', Icon: Droplets },
  { key: 'CORRELATIONS', label: 'Market Correlations', Icon: GitCompareArrows },
  { key: 'CALENDAR', label: 'Economic Calendar', Icon: Calendar },
  { key: 'SIGNALS', label: 'Trading Signals & AI', Icon: Activity, badgeType: 'SIGNALS' },
  { key: 'WATCHLIST', label: 'Watchlist', Icon: Star, badgeType: 'WATCHLIST' },
  { key: 'ALERTS', label: 'Alerts & Notifications', Icon: Bell, badgeType: 'ALERTS' },
  { key: 'SETTINGS', label: 'Settings', Icon: Settings },
];

export function TerminalSidebar({
  activeSection,
  onSelectSection,
  alertCount,
  watchlistCount,
  incomingSignalsCount,
  mobileOpen,
  onCloseMobile,
}: TerminalSidebarProps) {
  const renderSidebarBody = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-1">
        <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 dark:text-slate-500">
          CRYPTO &amp; MACRO TERMINAL
        </div>
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.Icon;
          const active = activeSection === item.key;

          let countVal = 0;
          let countClass = 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
          if (item.badgeType === 'ALERTS' && alertCount > 0) {
            countVal = alertCount;
            countClass = 'bg-rose-600 text-white';
          } else if (item.badgeType === 'SIGNALS' && incomingSignalsCount > 0) {
            countVal = incomingSignalsCount;
            countClass = 'bg-emerald-600 text-white';
          } else if (item.badgeType === 'WATCHLIST' && watchlistCount > 0) {
            countVal = watchlistCount;
            countClass = 'bg-blue-600/15 text-blue-700 dark:bg-sky-500/20 dark:text-sky-300';
          }

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectSection(item.key);
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {countVal > 0 && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : countClass
                  }`}
                >
                  {countVal}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0D182F]">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
          <Sparkles className="h-4 w-4 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
          <span>Dual-AI News Engine</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          Analyze SL Trading Academy &amp; TradingEconomics crypto feeds with Gemini + DeepSeek in Sinhala &amp; English.
        </p>
        <button
          type="button"
          onClick={() => {
            onSelectSection('SIGNALS');
            onCloseMobile();
          }}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
        >
          <span>Open Signal Desk</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        aria-label="Terminal navigation"
        className="hidden lg:block w-60 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#081021]"
      >
        <div className="sticky top-[61px] h-[calc(100vh-61px)] overflow-y-auto">
          {renderSidebarBody()}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#081021] overflow-y-auto">
            {renderSidebarBody()}
          </aside>
        </div>
      )}
    </>
  );
}
