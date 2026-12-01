import { Loader2, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CustomAnalysisResponse } from '../types';
import { SentimentBadge } from './SentimentBadge';

interface QuickAnalyzeModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionToken?: string | null;
  deepSeekToken?: string | null;
}

export function QuickAnalyzeModal({
  isOpen,
  onClose,
  sessionToken,
  deepSeekToken,
}: QuickAnalyzeModalProps) {
  const [mode, setMode] = useState<'URL' | 'TEXT'>('TEXT');
  const [inputVal, setInputVal] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CustomAnalysisResponse | null>(null);

  if (!isOpen) return null;

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = inputVal.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      if (deepSeekToken) {
        headers['X-DeepSeek-Session'] = `Bearer ${deepSeekToken}`;
      }
      const res = await fetch('/api/analyze-custom', {
        method: 'POST',
        headers,
        body: JSON.stringify(mode === 'URL' ? { url: trimmed } : { text: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Analysis failed.');
      }
      setResult(data as CustomAnalysisResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze input.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-analyzer-title"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 id="custom-analyzer-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
            Analyze News Snippet or Article URL
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close analyzer modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-4 px-5 py-5">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 w-fit dark:border-slate-700 dark:bg-[#081021]">
            <button
              type="button"
              onClick={() => {
                setMode('TEXT');
                setError(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'TEXT'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Paste News Text
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('URL');
                setError(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'URL'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Single Article URL
            </button>
          </div>

          {mode === 'TEXT' ? (
            <textarea
              rows={4}
              required
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Paste any Sinhala or English market news, CPI/Fed update, or headline to check if it is Bullish or Bearish..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
          ) : (
            <input
              type="url"
              required
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="https://www.sltradingacademy.com/p/2022-btc-us-data"
              className="h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{isLoading ? 'Analyzing...' : 'Check Bullish / Bearish'}</span>
            </button>
          </div>
        </form>

        {result && (
          <div className="max-h-[45vh] overflow-y-auto border-t border-slate-200 bg-slate-50 px-5 py-5 space-y-3 dark:border-slate-800 dark:bg-[#081021]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SentimentBadge sentiment={result.sentiment} confidence={result.confidence} size="md" />
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {result.assets.join(' · ') || 'General Market'}
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {result.headlineEn || result.title}
            </h3>
            {result.summarySi && (
              <p className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 dark:border-slate-800 dark:bg-[#0C1528] dark:text-slate-100">
                {result.summarySi}
              </p>
            )}
            <p className="text-sm text-slate-700 dark:text-slate-300">{result.summaryEn}</p>

            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0C1528]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Bullish Points</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {result.bullishFactors.length > 0 ? (
                    result.bullishFactors.map((f, i) => <li key={i}>• {f}</li>)
                  ) : (
                    <li className="text-slate-400">None identified</li>
                  )}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#0C1528]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-rose-400">
                  <TrendingDown className="h-3.5 w-3.5" />
                  <span>Bearish Points</span>
                </div>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {result.bearishFactors.length > 0 ? (
                    result.bearishFactors.map((f, i) => <li key={i}>• {f}</li>)
                  ) : (
                    <li className="text-slate-400">None identified</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
