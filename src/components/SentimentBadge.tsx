import { ArrowLeftRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { SentimentLabel } from '../types';

interface SentimentBadgeProps {
  sentiment: SentimentLabel;
  confidence?: number;
  size?: 'sm' | 'md';
}

const SENTIMENT_STYLES: Record<
  SentimentLabel,
  {
    text: string;
    label: string;
    bg: string;
    border: string;
    Icon: typeof TrendingUp;
  }
> = {
  BULLISH: {
    text: 'text-emerald-800 dark:text-emerald-300',
    label: 'Bullish',
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    border: 'border-emerald-300 dark:border-emerald-700/60',
    Icon: TrendingUp,
  },
  BEARISH: {
    text: 'text-rose-800 dark:text-rose-300',
    label: 'Bearish',
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    border: 'border-rose-300 dark:border-rose-700/60',
    Icon: TrendingDown,
  },
  MIXED: {
    text: 'text-amber-800 dark:text-amber-300',
    label: 'Mixed',
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    border: 'border-amber-300 dark:border-amber-700/60',
    Icon: ArrowLeftRight,
  },
  NEUTRAL: {
    text: 'text-slate-700 dark:text-slate-300',
    label: 'Neutral',
    bg: 'bg-slate-100 dark:bg-slate-800/80',
    border: 'border-slate-300 dark:border-slate-700',
    Icon: Minus,
  },
};

export function SentimentBadge({ sentiment, confidence, size = 'sm' }: SentimentBadgeProps) {
  const cfg = SENTIMENT_STYLES[sentiment];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.border} ${cfg.text} ${
        size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3'} aria-hidden="true" />
      <span>{cfg.label}</span>
      {typeof confidence === 'number' && (
        <span className="font-mono tabular-nums opacity-85">{confidence}%</span>
      )}
    </span>
  );
}
