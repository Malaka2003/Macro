import { RefreshCw } from 'lucide-react';

export type NavFilter = 'ALL' | 'INCOMING' | 'BULLISH' | 'BEARISH';

interface TopBarProps {
  activeNav: NavFilter;
  onSelectNav: (nav: NavFilter) => void;
  onSyncNow: () => void;
  isSyncing: boolean;
  incomingCount: number;
}

const NAV_ITEMS: { key: NavFilter; label: string }[] = [
  { key: 'ALL', label: 'All Signals' },
  { key: 'INCOMING', label: 'Incoming' },
  { key: 'BULLISH', label: 'Bullish' },
  { key: 'BEARISH', label: 'Bearish' },
];

export function TopBar({
  activeNav,
  onSelectNav,
  onSyncNow,
  isSyncing,
  incomingCount,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectNav('ALL');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          MarketPulse Brief
        </a>

        <nav className="hidden md:flex items-center gap-6" aria-label="Signal filters">
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.key;
            const activeUnderlineColor =
              item.key === 'BULLISH'
                ? 'bg-emerald-600'
                : item.key === 'BEARISH'
                  ? 'bg-rose-600'
                  : 'bg-blue-600';

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectNav(item.key)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? item.key === 'BULLISH'
                      ? 'text-emerald-700 font-semibold'
                      : item.key === 'BEARISH'
                        ? 'text-rose-700 font-semibold'
                        : 'text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                {item.key === 'INCOMING' && incomingCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-emerald-700">
                    ({incomingCount})
                  </span>
                )}
                {isActive && (
                  <span
                    className={`absolute inset-x-0 -bottom-[15px] h-0.5 ${activeUnderlineColor}`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
