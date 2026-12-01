import { Bell, Menu, Moon, Search, Settings, Sun, X } from 'lucide-react';
import type { NavSection } from '../types';

interface TerminalHeaderProps {
  activeSection: NavSection;
  onSelectSection: (sec: NavSection) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  alertCount: number;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

const QUICK_NAV: { key: NavSection; label: string }[] = [
  { key: 'DASHBOARD', label: 'Dashboard' },
  { key: 'CRYPTO', label: 'Crypto Market' },
  { key: 'MACRO', label: 'Macro Data' },
  { key: 'LIQUIDITY', label: 'Liquidity' },
  { key: 'CALENDAR', label: 'Calendar' },
  { key: 'SIGNALS', label: 'AI Signals' },
];

export function TerminalHeader({
  activeSection,
  onSelectSection,
  searchQuery,
  onChangeSearch,
  theme,
  onToggleTheme,
  alertCount,
  mobileMenuOpen,
  onToggleMobileMenu,
}: TerminalHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#081021]/95">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        {/* Zone 1: Brand + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onSelectSection('DASHBOARD');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-500 font-display text-sm font-extrabold text-white shadow-sm">
              M
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              MACRO<span className="text-blue-600 dark:text-sky-400">VAULT</span>
            </span>
          </a>
        </div>

        {/* Zone 2: Primary Top Section Links */}
        <nav className="hidden xl:flex items-center gap-1" aria-label="Primary sections">
          {QUICK_NAV.map((item) => {
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectSection(item.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Search, Theme Switch, Alerts & Settings */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative hidden sm:block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Search BTC, CPI, DXY..."
              aria-label="Global terminal search"
              className="h-9 w-48 lg:w-60 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('ALERTS')}
            aria-label="Open alerts and notifications"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                {alertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('SETTINGS')}
            aria-label="Open terminal settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
