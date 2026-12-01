export type SentimentLabel = 'BULLISH' | 'BEARISH' | 'MIXED' | 'NEUTRAL';

export type ImpactLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export type MetricDirection = 'UP' | 'DOWN' | 'FLAT';

export type ConsensusStatus = 'DUAL_AGREE' | 'DUAL_DIVERGE' | 'SINGLE_ENGINE';

export type NavSection =
  | 'DASHBOARD'
  | 'CRYPTO'
  | 'MACRO'
  | 'LIQUIDITY'
  | 'CORRELATIONS'
  | 'CALENDAR'
  | 'SIGNALS'
  | 'WATCHLIST'
  | 'ALERTS'
  | 'SETTINGS';

export interface KeyMetric {
  label: string;
  value: string;
  direction: MetricDirection;
}

export interface ModelVerdict {
  provider: 'Gemini' | 'DeepSeek';
  model: string;
  sentiment: SentimentLabel;
  confidence: number;
  summary: string;
}

export interface AiEngineStatus {
  geminiReady: boolean;
  deepseekConfiguredViaEnv: boolean;
  deepseekSessionConnected: boolean;
}

export interface AnalyzedArticle {
  id: string;
  url: string;
  sourceName: string;
  title: string;
  headlineEn: string;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  excerpt: string;
  bodyText: string;
  sentiment: SentimentLabel;
  confidence: number;
  impact: ImpactLevel;
  assets: string[];
  summarySi: string;
  summaryEn: string;
  bullishFactors: string[];
  bearishFactors: string[];
  keyMetrics: KeyMetric[];
  modelVerdicts: ModelVerdict[];
  consensusStatus: ConsensusStatus;
  analyzedAt: string;
  isNew?: boolean;
}

export interface SiteFeedResponse {
  siteUrl: string;
  siteTitle: string;
  page: number;
  hasMore: boolean;
  cryptoFiltered: boolean;
  fetchedAt: string;
  articles: AnalyzedArticle[];
  cachedCount: number;
  freshlyAnalyzedCount: number;
  aiStatus: AiEngineStatus;
}

export interface CustomAnalysisResponse {
  title: string;
  sourceUrl: string | null;
  sentiment: SentimentLabel;
  confidence: number;
  impact: ImpactLevel;
  assets: string[];
  headlineEn: string;
  summarySi: string;
  summaryEn: string;
  bullishFactors: string[];
  bearishFactors: string[];
  keyMetrics: KeyMetric[];
  modelVerdicts: ModelVerdict[];
  consensusStatus: ConsensusStatus;
  analyzedAt: string;
}

export interface TimeSeriesPoint {
  time: string;
  value: number;
}

export interface CoinMarketItem {
  id: string;
  rank: number;
  symbol: string;
  name: string;
  image: string;
  currentPrice: number;
  priceChange24h: number;
  priceChange7d: number;
  marketCap: number;
  volume24h: number;
  dominancePct: number;
  sparkline: number[];
  fundingRatePct: number | null;
}

export interface FearGreedData {
  value: number;
  classification: string;
  updatedAt: string;
  history: { time: string; value: number; classification: string }[];
}

export interface MacroIndicatorItem {
  id: string;
  seriesId: string;
  label: string;
  shortLabel: string;
  value: number;
  displayValue: string;
  unit: string;
  change: number;
  displayChange: string;
  direction: MetricDirection;
  updatedAt: string;
  source: string;
  description: string;
  history: TimeSeriesPoint[];
}

export interface LiquidityMetricItem {
  id: string;
  seriesId: string;
  label: string;
  shortLabel: string;
  latestValue: number;
  displayValue: string;
  unit: string;
  changePct: number;
  updatedAt: string;
  source: string;
  history: TimeSeriesPoint[];
}

export interface EconomicEventItem {
  id: string;
  dateIso: string;
  dateLabel: string;
  timeUtc: string;
  title: string;
  country: string;
  category: 'CPI' | 'FOMC' | 'NFP' | 'GDP' | 'RATES';
  impact: ImpactLevel;
  previous: string;
  forecast: string;
  actual: string;
  daysUntil: number;
  source: string;
}

export interface CorrelationSeries {
  id: 'BTC_DXY' | 'BTC_M2' | 'BTC_SP500';
  label: string;
  assetA: string;
  assetB: string;
  pearsonR: number;
  regime: string;
  interpretation: string;
  scatterPoints: { x: number; y: number; date: string }[];
  btcIndexed: TimeSeriesPoint[];
  macroIndexed: TimeSeriesPoint[];
}

export interface DerivativesSummary {
  totalOpenInterestBtc: number;
  btcFundingRatePct: number;
  ethFundingRatePct: number;
  solFundingRatePct: number;
  topExchanges: { name: string; openInterestBtc: number; tradeVolume24hBtc: number }[];
}

export interface MacroDashboardResponse {
  fetchedAt: string;
  globalMarketCapUsd: number;
  globalMarketCapChange24h: number;
  totalVolume24hUsd: number;
  btcDominancePct: number;
  ethDominancePct: number;
  fearGreed: FearGreedData;
  coins: CoinMarketItem[];
  btcHistory: TimeSeriesPoint[];
  ethHistory: TimeSeriesPoint[];
  solHistory: TimeSeriesPoint[];
  macroIndicators: MacroIndicatorItem[];
  liquidityMetrics: LiquidityMetricItem[];
  economicCalendar: EconomicEventItem[];
  correlations: CorrelationSeries[];
  derivativesSummary: DerivativesSummary;
}
