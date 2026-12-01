import { Calendar as CalendarIcon, Clock } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ImpactLevel, MacroDashboardResponse } from '../types';

interface EconomicCalendarPageProps {
  data: MacroDashboardResponse | null;
}

export function EconomicCalendarPage({ data }: EconomicCalendarPageProps) {
  const [impactFilter, setImpactFilter] = useState<'ALL' | ImpactLevel>('ALL');
  const events = useMemo(() => {
    const list = data?.economicCalendar || [];
    if (impactFilter === 'ALL') return list;
    return list.filter((e) => e.impact === impactFilter);
  }, [data, impactFilter]);

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Economic Calendar &amp; Macro Releases
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upcoming FOMC meetings, US CPI inflation prints, Non-Farm Payrolls, and GDP releases
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#0C1528]">
          {(['ALL', 'HIGH', 'MEDIUM'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setImpactFilter(lvl)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                impactFilter === lvl
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {lvl === 'ALL' ? 'All Events' : `${lvl} Impact`}
            </button>
          ))}
        </div>
      </div>

      {/* Countdown Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(data?.economicCalendar || []).slice(0, 3).map((ev) => (
          <div
            key={ev.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0C1528]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-blue-600 dark:text-sky-400">
                <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{ev.dateLabel}</span>
              </span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  ev.impact === 'HIGH'
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {ev.impact}
              </span>
            </div>
            <h2 className="mt-2 font-display text-sm font-bold text-slate-900 dark:text-white">
              {ev.title}
            </h2>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {ev.timeUtc}
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                In {ev.daysUntil} days
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Full Calendar Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Scheduled Macro Releases Comparison Table
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#081021] dark:text-slate-400">
                <th className="px-5 py-3 font-semibold">Date &amp; UTC</th>
                <th className="px-4 py-3 font-semibold">Event</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Impact</th>
                <th className="px-4 py-3 text-right font-semibold">Previous</th>
                <th className="px-4 py-3 text-right font-semibold">Forecast / Focus</th>
                <th className="px-5 py-3 text-right font-semibold">Countdown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {ev.dateIso} · {ev.timeUtc}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-900 dark:text-white">{ev.title}</div>
                    <div className="text-[11px] text-slate-500">{ev.source}</div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-slate-600 dark:text-slate-300">
                    {ev.category}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        ev.impact === 'HIGH'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ev.impact}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {ev.previous}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {ev.forecast}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-bold text-blue-600 dark:text-sky-400 tabular-nums">
                    T-{ev.daysUntil}d
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
