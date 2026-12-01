export type SentimentLabel = 'BULLISH' | 'BEARISH' | 'MIXED' | 'NEUTRAL';
export type ImpactLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type MetricDirection = 'UP' | 'DOWN' | 'FLAT';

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
  consensusStatus: 'DUAL_AGREE' | 'DUAL_DIVERGE' | 'SINGLE_ENGINE';
  analyzedAt: string;
  isNew?: boolean;
}

export interface AiEngineStatus {
  geminiReady: boolean;
  deepseekConfiguredViaEnv: boolean;
  deepseekSessionConnected: boolean;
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
  consensusStatus: 'DUAL_AGREE' | 'DUAL_DIVERGE' | 'SINGLE_ENGINE';
  analyzedAt: string;
}
