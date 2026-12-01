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
    text: 'text-emerald-800',
    label: 'Bullish',
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
    Icon: TrendingUp,
  },
  BEARISH: {
    text: 'text-rose-800',
    label: 'Bearish',
    bg: 'bg-rose-50',
    border: 'border-rose-300',
    Icon: TrendingDown,
  },
  MIXED: {
    text: 'text-amber-800',
    label: 'Mixed',
    bg: 'bg-amber-50',
    border: 'border-amber-300',
    Icon: ArrowLeftRight,
  },
  NEUTRAL: {
    text: 'text-slate-700',
    label: 'Neutral',
    bg: 'bg-slate-100',
    border: 'border-slate-300',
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
