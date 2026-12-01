import { ArrowDownRight, ArrowRight, ArrowUpRight, ExternalLink, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AnalyzedArticle } from '../types';
import { SentimentBadge } from './SentimentBadge';
import type { LanguageMode } from './SiteControlBar';

interface ArticleInspectorProps {
  article: AnalyzedArticle | null;
  languageMode: LanguageMode;
  embedded?: boolean;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ArticleInspector({
  article,
  languageMode,
  embedded = false,
}: ArticleInspectorProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [article?.id]);

  if (!article) {
    return (
      <aside className="flex min-h-[420px] flex-col items-center justify-center bg-slate-50/50 px-6 py-16 text-center">
        <p className="font-display text-base font-semibold text-slate-900">
          Select a post to inspect its breakdown
        </p>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          Choose any article from the feed to review its Bullish vs Bearish comparison table, extracted market figures, and Sinhala/English verdict.
        </p>
      </aside>
    );
  }

  const safeExternalUrl = isSafeHttpUrl(article.url) ? article.url : null;
  const maxFactorRows = Math.max(
    article.bullishFactors.length,
    article.bearishFactors.length,
    1
  );

  return (
    <aside
      aria-label="Selected article sentiment analysis"
      className={
        embedded
          ? 'rounded-xl border border-slate-200 bg-white overflow-hidden'
          : 'bg-white lg:sticky lg:top-[61px] lg:max-h-[calc(100vh-61px)] lg:overflow-y-auto'
      }
    >
      <div className="divide-y divide-slate-200">
        {/* Header & Verdict */}
        <div className="px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SentimentBadge
                sentiment={article.sentiment}
                confidence={article.confidence}
                size="md"
              />
              <span
                className={`text-xs font-semibold ${
                  article.impact === 'HIGH'
                    ? 'text-rose-700'
                    : article.impact === 'MEDIUM'
                      ? 'text-amber-700'
                      : 'text-slate-600'
                }`}
              >
                {article.impact} Impact
              </span>
            </div>

            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open Original Post</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          <h2 className="mt-3 font-display text-xl font-bold leading-snug text-slate-900">
            {article.title}
          </h2>

          {article.headlineEn && article.headlineEn !== article.title && (
            <p className="mt-1.5 text-sm font-medium text-slate-600">
              {article.headlineEn}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
            <span className="font-semibold text-blue-700">{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {article.publishedAt
                ? new Date(article.publishedAt).toLocaleString([], {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'Archive Entry'}
            </span>
            {article.assets.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-slate-700">{article.assets.join(' · ')}</span>
              </>
            )}
          </div>

          {article.thumbnailUrl && !imgError && (
            <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img
                src={article.thumbnailUrl}
                alt={article.headlineEn || article.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-44 w-full object-cover"
              />
            </div>
          )}
        </div>

        {/* AI Bilingual Verdict */}
        <div className="space-y-3 px-5 py-5 sm:px-6">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500">
            Sentiment Verdict
          </h3>

          {languageMode === 'SI_EN' && article.summarySi && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3.5">
              <div className="text-xs font-semibold text-blue-900">සිංහල විශ්ලේෂණය</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-900">
                {article.summarySi}
              </p>
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-slate-600">English Market Summary</div>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
              {article.summaryEn}
            </p>
          </div>
        </div>

        {/* AI Model Comparison Table */}
        {article.modelVerdicts && article.modelVerdicts.length > 0 && (
          <div className="px-5 py-5 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                AI Engine Comparison Table
              </h3>
              <span
                className={`text-xs font-semibold ${
                  article.consensusStatus === 'DUAL_AGREE'
                    ? 'text-emerald-700'
                    : article.consensusStatus === 'DUAL_DIVERGE'
                      ? 'text-amber-700'
                      : 'text-slate-600'
                }`}
              >
                {article.consensusStatus === 'DUAL_AGREE'
                  ? 'Dual-AI Verified (Agree)'
                  : article.consensusStatus === 'DUAL_DIVERGE'
                    ? 'Dual-AI Divergent'
                    : 'Gemini Engine'}
              </span>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-3 py-2 font-semibold">AI Engine</th>
                    <th className="px-3 py-2 font-semibold">Signal & Score</th>
                    <th className="px-3 py-2 font-semibold">Key Reasoning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {article.modelVerdicts.map((v) => (
                    <tr
                      key={v.provider}
                      className={v.provider === 'Gemini' ? 'bg-sky-50/25' : 'bg-indigo-50/25'}
                    >
                      <td className="px-3 py-2.5 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{v.provider}</div>
                        <div className="font-mono text-[11px] text-slate-500">{v.model}</div>
                      </td>
                      <td className="px-3 py-2.5 align-top whitespace-nowrap">
                        <SentimentBadge sentiment={v.sentiment} confidence={v.confidence} />
                      </td>
                      <td className="px-3 py-2.5 align-top leading-relaxed text-slate-700">
                        {v.summary || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Key Extracted Metrics */}
        {article.keyMetrics.length > 0 && (
          <div className="px-5 py-5 sm:px-6">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500">
              Extracted Market Figures
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {article.keyMetrics.map((metric, idx) => {
                const metricSurface =
                  metric.direction === 'UP'
                    ? 'border-emerald-200 bg-emerald-50/50'
                    : metric.direction === 'DOWN'
                      ? 'border-rose-200 bg-rose-50/50'
                      : 'border-slate-200 bg-slate-50';

                return (
                  <div
                    key={`${metric.label}-${idx}`}
                    className={`rounded-lg border px-3 py-2.5 ${metricSurface}`}
                  >
                    <div className="truncate text-xs font-medium text-slate-600">{metric.label}</div>
                    <div className="mt-1 flex items-center gap-1 font-mono text-xs font-bold text-slate-900 tabular-nums">
                      {metric.direction === 'UP' && (
                        <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      )}
                      {metric.direction === 'DOWN' && (
                        <ArrowDownRight className="h-3.5 w-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                      )}
                      {metric.direction === 'FLAT' && (
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{metric.value}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bullish vs Bearish Comparison Table */}
        <div className="px-5 py-5 sm:px-6">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500">
            Bullish vs Bearish Comparison Table
          </h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="w-1/2 bg-emerald-50 px-3.5 py-2.5 font-semibold text-emerald-800 border-r border-slate-200">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bullish Catalysts ({article.bullishFactors.length})</span>
                    </span>
                  </th>
                  <th className="w-1/2 bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-800">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bearish Risks ({article.bearishFactors.length})</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {Array.from({ length: maxFactorRows }).map((_, idx) => {
                  const bull = article.bullishFactors[idx];
                  const bear = article.bearishFactors[idx];
                  return (
                    <tr key={idx}>
                      <td className="w-1/2 px-3.5 py-2.5 align-top leading-relaxed text-slate-700 border-r border-slate-200 bg-emerald-50/15">
                        {bull ? (
                          <span>• {bull}</span>
                        ) : idx === 0 ? (
                          <span className="text-slate-400">No strong bullish drivers noted.</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="w-1/2 px-3.5 py-2.5 align-top leading-relaxed text-slate-700 bg-rose-50/15">
                        {bear ? (
                          <span>• {bear}</span>
                        ) : idx === 0 ? (
                          <span className="text-slate-400">No major bearish risks noted.</span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Full Cleaned Excerpt */}
        <div className="px-5 py-5 sm:px-6">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500">
            Extracted Source Data
          </h3>
          <p className="mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
            {article.bodyText.slice(0, 1800)}
            {article.bodyText.length > 1800 ? '...' : ''}
          </p>
        </div>
      </div>
    </aside>
  );
}
