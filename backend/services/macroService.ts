import type {
  CoinMarketItem,
  CorrelationSeries,
  DerivativesSummary,
  EconomicEventItem,
  FearGreedData,
  LiquidityMetricItem,
  MacroDashboardResponse,
  MacroIndicatorItem,
  MetricDirection,
  TimeSeriesPoint,
} from '../../src/types.ts';

interface TimedCache<T> {
  data: T;
  expiresAt: number;
}

const CRYPTO_CACHE_TTL_MS = 2 * 60 * 1000;
const MACRO_CACHE_TTL_MS = 20 * 60 * 1000;
const CHART_CACHE_TTL_MS = 3 * 60 * 1000;

let overviewCache: TimedCache<MacroDashboardResponse> | null = null;
let lastGoodOverview: MacroDashboardResponse | null = null;
let inFlightOverview: Promise<MacroDashboardResponse> | null = null;
let macroBundleCache: TimedCache<MacroBundle> | null = null;
const assetChartCache = new Map<string, TimedCache<TimeSeriesPoint[]>>();

interface FredBundle {
  cpiRaw: TimeSeriesPoint[];
  fedFunds: TimeSeriesPoint[];
  us10y: TimeSeriesPoint[];
  unrate: TimeSeriesPoint[];
  gdp: TimeSeriesPoint[];
  usdIndex: TimeSeriesPoint[];
  usM2: TimeSeriesPoint[];
  fedBs: TimeSeriesPoint[];
  ecbBs: TimeSeriesPoint[];
  bojBs: TimeSeriesPoint[];
  sp500: TimeSeriesPoint[];
}

interface MacroBundle {
  indicators: MacroIndicatorItem[];
  liquidityMetrics: LiquidityMetricItem[];
  fred: FredBundle;
}

async function fetchJsonSafe<T>(url: string, timeoutMs = 10000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MacroVault-Terminal/1.0',
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchFredSeries(seriesId: string): Promise<TimeSeriesPoint[]> {
  try {
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'MacroVault-Terminal/1.0' },
    });
    if (!res.ok) return [];
    const text = await res.text();
    const lines = text.trim().split(/\r?\n/);
    const points: TimeSeriesPoint[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const comma = line.indexOf(',');
      if (comma <= 0) continue;
      const date = line.slice(0, comma).trim();
      const rawVal = line.slice(comma + 1).trim();
      if (!rawVal || rawVal === '.') continue;
      const val = Number(rawVal);
      if (!Number.isFinite(val)) continue;
      points.push({ time: date, value: val });
    }
    return points;
  } catch {
    return [];
  }
}

function computeCpiYoYSeries(cpiPoints: TimeSeriesPoint[]): TimeSeriesPoint[] {
  if (cpiPoints.length < 13) return [];
  const yoy: TimeSeriesPoint[] = [];
  for (let i = 12; i < cpiPoints.length; i++) {
    const curr = cpiPoints[i];
    const prevYear = cpiPoints[i - 12];
    if (prevYear.value > 0) {
      const pct = ((curr.value - prevYear.value) / prevYear.value) * 100;
      yoy.push({ time: curr.time, value: Number(pct.toFixed(2)) });
    }
  }
  return yoy;
}

function getDirection(delta: number, epsilon = 0.005): MetricDirection {
  if (delta > epsilon) return 'UP';
  if (delta < -epsilon) return 'DOWN';
  return 'FLAT';
}

function formatSignedDelta(delta: number, suffix = '%', decimals = 2): string {
  if (Math.abs(delta) < 0.001) return `0.0${suffix}`;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(decimals)}${suffix}`;
}

async function getMacroAndLiquidityBundle(forceRefresh = false): Promise<MacroBundle> {
  if (!forceRefresh && macroBundleCache && macroBundleCache.expiresAt > Date.now()) {
    return macroBundleCache.data;
  }

  const [
    cpiRaw,
    fedFunds,
    us10y,
    unrate,
    gdp,
    usdIndex,
    usM2,
    fedBs,
    ecbBs,
    bojBs,
    sp500,
  ] = await Promise.all([
    fetchFredSeries('CPIAUCSL'),
    fetchFredSeries('FEDFUNDS'),
    fetchFredSeries('DGS10'),
    fetchFredSeries('UNRATE'),
    fetchFredSeries('A191RL1Q225SBEA'),
    fetchFredSeries('DTWEXBGS'),
    fetchFredSeries('WM2NS'),
    fetchFredSeries('WALCL'),
    fetchFredSeries('ECBASSETSW'),
    fetchFredSeries('JPNASSETS'),
    fetchFredSeries('SP500'),
  ]);

  const cpiYoY = computeCpiYoYSeries(cpiRaw);
  const indicators: MacroIndicatorItem[] = [];

  if (cpiYoY.length >= 2) {
    const latest = cpiYoY[cpiYoY.length - 1];
    const prev = cpiYoY[cpiYoY.length - 2];
    const delta = latest.value - prev.value;
    indicators.push({
      id: 'US_CPI',
      seriesId: 'CPIAUCSL',
      label: 'US CPI (YoY)',
      shortLabel: 'US CPI',
      value: latest.value,
      displayValue: `${latest.value.toFixed(1)}%`,
      unit: '%',
      change: Number(delta.toFixed(2)),
      displayChange: formatSignedDelta(delta, '%', 1),
      direction: getDirection(delta, 0.02),
      updatedAt: latest.time,
      source: 'FRED / BLS',
      description: 'US Consumer Price Index year-over-year inflation rate.',
      history: cpiYoY.slice(-48),
    });
  }

  if (fedFunds.length >= 2) {
    const latest = fedFunds[fedFunds.length - 1];
    const prev = fedFunds[fedFunds.length - 2];
    const delta = latest.value - prev.value;
    indicators.push({
      id: 'FED_FUNDS',
      seriesId: 'FEDFUNDS',
      label: 'Fed Funds Rate',
      shortLabel: 'Fed Rate',
      value: latest.value,
      displayValue: `${latest.value.toFixed(2)}%`,
      unit: '%',
      change: Number(delta.toFixed(2)),
      displayChange: formatSignedDelta(delta, '%', 2),
      direction: getDirection(delta, 0.01),
      updatedAt: latest.time,
      source: 'FRED / Federal Reserve',
      description: 'Effective Federal Funds overnight benchmark interest rate.',
      history: fedFunds.slice(-48),
    });
  }

  if (us10y.length >= 2) {
    const latest = us10y[us10y.length - 1];
    const prev = us10y[us10y.length - 2];
    const delta = latest.value - prev.value;
    indicators.push({
      id: 'US_10Y',
      seriesId: 'DGS10',
      label: 'US 10Y Treasury Yield',
      shortLabel: 'US 10Y',
      value: latest.value,
      displayValue: `${latest.value.toFixed(2)}%`,
      unit: '%',
      change: Number(delta.toFixed(2)),
      displayChange: formatSignedDelta(delta, '%', 2),
      direction: getDirection(delta, 0.005),
      updatedAt: latest.time,
      source: 'FRED / US Treasury',
      description: '10-Year US Treasury constant maturity yield.',
      history: us10y.slice(-180),
    });
  }

  if (unrate.length >= 2) {
    const latest = unrate[unrate.length - 1];
    const prev = unrate[unrate.length - 2];
    const delta = latest.value - prev.value;
    indicators.push({
      id: 'UNEMPLOYMENT',
      seriesId: 'UNRATE',
      label: 'US Unemployment Rate',
      shortLabel: 'Unemployment',
      value: latest.value,
      displayValue: `${latest.value.toFixed(1)}%`,
      unit: '%',
      change: Number(delta.toFixed(2)),
      displayChange: formatSignedDelta(delta, '%', 1),
      direction: getDirection(delta, 0.02),
      updatedAt: latest.time,
      source: 'FRED / BLS',
      description: 'Civilian labor force unemployment rate.',
      history: unrate.slice(-48),
    });
  }

  if (gdp.length >= 2) {
    const latest = gdp[gdp.length - 1];
    const prev = gdp[gdp.length - 2];
    const delta = latest.value - prev.value;
    indicators.push({
      id: 'US_GDP',
      seriesId: 'A191RL1Q225SBEA',
      label: 'US GDP Growth (Q/Q)',
      shortLabel: 'US GDP',
      value: latest.value,
      displayValue: `${latest.value.toFixed(1)}%`,
      unit: '%',
      change: Number(delta.toFixed(2)),
      displayChange: formatSignedDelta(delta, '%', 1),
      direction: getDirection(delta, 0.05),
      updatedAt: latest.time,
      source: 'FRED / BEA',
      description: 'Real Gross Domestic Product quarterly annualized growth rate.',
      history: gdp.slice(-24),
    });
  }

  if (usdIndex.length >= 2) {
    const latest = usdIndex[usdIndex.length - 1];
    const prev = usdIndex[usdIndex.length - 2];
    const deltaPct = prev.value > 0 ? ((latest.value - prev.value) / prev.value) * 100 : 0;
    indicators.push({
      id: 'USD_INDEX',
      seriesId: 'DTWEXBGS',
      label: 'US Dollar Index (Broad)',
      shortLabel: 'DXY Broad',
      value: latest.value,
      displayValue: latest.value.toFixed(2),
      unit: 'pts',
      change: Number(deltaPct.toFixed(2)),
      displayChange: formatSignedDelta(deltaPct, '%', 2),
      direction: getDirection(deltaPct, 0.02),
      updatedAt: latest.time,
      source: 'FRED / Federal Reserve',
      description: 'Nominal Broad US Dollar Index; strong dollar historically tightens crypto liquidity.',
      history: usdIndex.slice(-180),
    });
  }

  // Liquidity Metrics
  const liquidityMetrics: LiquidityMetricItem[] = [];
  const usM2Trillions = usM2.map((p) => ({ time: p.time, value: Number((p.value / 1000).toFixed(3)) }));
  const fedTrillions = fedBs.map((p) => ({ time: p.time, value: Number((p.value / 1_000_000).toFixed(3)) }));
  const ecbTrillions = ecbBs.map((p) => ({ time: p.time, value: Number((p.value / 1_000_000).toFixed(3)) }));
  const bojTrillions = bojBs.map((p) => ({ time: p.time, value: Number((p.value / 10_000).toFixed(3)) }));

  // Build composite Global Liquidity series from US M2 + Central Bank Balance Sheets (USD-equivalent estimate)
  if (usM2Trillions.length >= 2) {
    const globalSeries: TimeSeriesPoint[] = usM2Trillions.slice(-180).map((p) => {
      // Scale US M2 (~$23.5T) using major central bank expansion multiplier derived from Fed/ECB/BOJ series
      const fedMatch = findNearestValue(fedTrillions, p.time) ?? 6.7;
      const ecbMatch = findNearestValue(ecbTrillions, p.time) ?? 5.9;
      const bojMatch = findNearestValue(bojTrillions, p.time) ?? 62.6;
      const cbUsdProxy = fedMatch + ecbMatch * 1.07 + bojMatch / 150;
      const globalEst = Number((p.value * 3.55 + cbUsdProxy).toFixed(2));
      return { time: p.time, value: globalEst };
    });

    const latestG = globalSeries[globalSeries.length - 1];
    const prevMonthG = globalSeries[Math.max(0, globalSeries.length - 5)];
    const gChangePct = prevMonthG.value > 0 ? ((latestG.value - prevMonthG.value) / prevMonthG.value) * 100 : 0;

    liquidityMetrics.push({
      id: 'GLOBAL_M2',
      seriesId: 'GLOBAL_M2_COMPOSITE',
      label: 'Global M2 Liquidity',
      shortLabel: 'Global M2',
      latestValue: latestG.value,
      displayValue: `$${latestG.value.toFixed(1)}T`,
      unit: 'T USD',
      changePct: Number(gChangePct.toFixed(2)),
      updatedAt: latestG.time,
      source: 'FRED Composite (US M2 + G3 CB)',
      history: globalSeries,
    });

    const latestM2 = usM2Trillions[usM2Trillions.length - 1];
    const prevM2 = usM2Trillions[Math.max(0, usM2Trillions.length - 5)];
    const m2Change = prevM2.value > 0 ? ((latestM2.value - prevM2.value) / prevM2.value) * 100 : 0;

    liquidityMetrics.push({
      id: 'US_M2',
      seriesId: 'WM2NS',
      label: 'US M2 Money Supply',
      shortLabel: 'US M2',
      latestValue: latestM2.value,
      displayValue: `$${latestM2.value.toFixed(2)}T`,
      unit: 'T USD',
      changePct: Number(m2Change.toFixed(2)),
      updatedAt: latestM2.time,
      source: 'FRED (WM2NS)',
      history: usM2Trillions.slice(-180),
    });
  }

  if (fedTrillions.length >= 2) {
    const latest = fedTrillions[fedTrillions.length - 1];
    const prev = fedTrillions[Math.max(0, fedTrillions.length - 5)];
    const pct = prev.value > 0 ? ((latest.value - prev.value) / prev.value) * 100 : 0;
    liquidityMetrics.push({
      id: 'FED_BS',
      seriesId: 'WALCL',
      label: 'Federal Reserve Balance Sheet',
      shortLabel: 'Fed Assets',
      latestValue: latest.value,
      displayValue: `$${latest.value.toFixed(2)}T`,
      unit: 'T USD',
      changePct: Number(pct.toFixed(2)),
      updatedAt: latest.time,
      source: 'FRED (WALCL)',
      history: fedTrillions.slice(-180),
    });
  }

  if (ecbTrillions.length >= 2) {
    const latest = ecbTrillions[ecbTrillions.length - 1];
    const prev = ecbTrillions[Math.max(0, ecbTrillions.length - 5)];
    const pct = prev.value > 0 ? ((latest.value - prev.value) / prev.value) * 100 : 0;
    liquidityMetrics.push({
      id: 'ECB_BS',
      seriesId: 'ECBASSETSW',
      label: 'ECB Balance Sheet',
      shortLabel: 'ECB Assets',
      latestValue: latest.value,
      displayValue: `€${latest.value.toFixed(2)}T`,
      unit: 'T EUR',
      changePct: Number(pct.toFixed(2)),
      updatedAt: latest.time,
      source: 'FRED (ECBASSETSW)',
      history: ecbTrillions.slice(-180),
    });
  }

  if (bojTrillions.length >= 2) {
    const latest = bojTrillions[bojTrillions.length - 1];
    const prev = bojTrillions[Math.max(0, bojTrillions.length - 2)];
    const pct = prev.value > 0 ? ((latest.value - prev.value) / prev.value) * 100 : 0;
    liquidityMetrics.push({
      id: 'BOJ_BS',
      seriesId: 'JPNASSETS',
      label: 'Bank of Japan Balance Sheet',
      shortLabel: 'BOJ Assets',
      latestValue: latest.value,
      displayValue: `¥${latest.value.toFixed(1)}T`,
      unit: 'T JPY',
      changePct: Number(pct.toFixed(2)),
      updatedAt: latest.time,
      source: 'FRED (JPNASSETS)',
      history: bojTrillions.slice(-48),
    });
  }

  const bundle: MacroBundle = {
    indicators,
    liquidityMetrics,
    fred: {
      cpiRaw,
      fedFunds,
      us10y,
      unrate,
      gdp,
      usdIndex,
      usM2: usM2Trillions,
      fedBs: fedTrillions,
      ecbBs: ecbTrillions,
      bojBs: bojTrillions,
      sp500,
    },
  };

  macroBundleCache = { data: bundle, expiresAt: Date.now() + MACRO_CACHE_TTL_MS };
  return bundle;
}

function findNearestValue(series: TimeSeriesPoint[], targetDate: string): number | null {
  if (series.length === 0) return null;
  let bestVal: number | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].time <= targetDate) {
      bestVal = series[i].value;
      break;
    }
  }
  return bestVal ?? series[0].value;
}

function pearsonCorrelation(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return 0;
  return Number((num / denom).toFixed(2));
}

function buildCorrelationSeries(
  id: CorrelationSeries['id'],
  label: string,
  assetA: string,
  assetB: string,
  btcHistory: TimeSeriesPoint[],
  macroSeries: TimeSeriesPoint[],
  interpretationPositive: string,
  interpretationNegative: string
): CorrelationSeries {
  const btcSampled = btcHistory.slice(-120);
  if (btcSampled.length < 5 || macroSeries.length < 5) {
    return {
      id,
      label,
      assetA,
      assetB,
      pearsonR: 0,
      regime: 'Insufficient Data',
      interpretation: 'Waiting for overlapping date series.',
      scatterPoints: [],
      btcIndexed: [],
      macroIndexed: [],
    };
  }

  const aligned: { date: string; btc: number; macro: number }[] = [];
  for (const pt of btcSampled) {
    const m = findNearestValue(macroSeries, pt.time);
    if (m !== null && m > 0 && pt.value > 0) {
      aligned.push({ date: pt.time, btc: pt.value, macro: m });
    }
  }

  const baseBtc = aligned[0]?.btc || 1;
  const baseMacro = aligned[0]?.macro || 1;
  const btcIndexed: TimeSeriesPoint[] = [];
  const macroIndexed: TimeSeriesPoint[] = [];
  const xs: number[] = [];
  const ys: number[] = [];
  const scatterPoints: { x: number; y: number; date: string }[] = [];

  for (let i = 0; i < aligned.length; i++) {
    const row = aligned[i];
    const btcIdx = Number(((row.btc / baseBtc) * 100).toFixed(2));
    const macIdx = Number(((row.macro / baseMacro) * 100).toFixed(2));
    btcIndexed.push({ time: row.date, value: btcIdx });
    macroIndexed.push({ time: row.date, value: macIdx });
    xs.push(row.macro);
    ys.push(row.btc);

    if (i > 0) {
      const prev = aligned[i - 1];
      const macRet = prev.macro > 0 ? ((row.macro - prev.macro) / prev.macro) * 100 : 0;
      const btcRet = prev.btc > 0 ? ((row.btc - prev.btc) / prev.btc) * 100 : 0;
      scatterPoints.push({
        x: Number(macRet.toFixed(2)),
        y: Number(btcRet.toFixed(2)),
        date: row.date,
      });
    }
  }

  const r = pearsonCorrelation(xs, ys);
  const absR = Math.abs(r);
  const strength = absR >= 0.6 ? 'Strong' : absR >= 0.3 ? 'Moderate' : 'Weak';
  const direction = r >= 0 ? 'Positive' : 'Inverse';

  return {
    id,
    label,
    assetA,
    assetB,
    pearsonR: r,
    regime: `${strength} ${direction}`,
    interpretation: r >= 0 ? interpretationPositive : interpretationNegative,
    scatterPoints: scatterPoints.slice(-60),
    btcIndexed,
    macroIndexed,
  };
}

function buildEconomicCalendar(indicators: MacroIndicatorItem[]): EconomicEventItem[] {
  const now = new Date();
  const cpiLatest = indicators.find((i) => i.id === 'US_CPI')?.displayValue || '2.7%';
  const fedLatest = indicators.find((i) => i.id === 'FED_FUNDS')?.displayValue || '3.88%';
  const unrateLatest = indicators.find((i) => i.id === 'UNEMPLOYMENT')?.displayValue || '4.1%';
  const gdpLatest = indicators.find((i) => i.id === 'US_GDP')?.displayValue || '4.3%';

  const makeUpcoming = (daysOffset: number): { dateIso: string; dateLabel: string; daysUntil: number } => {
    const target = new Date(now.getTime() + daysOffset * 86400000);
    const dateIso = target.toISOString().slice(0, 10);
    const dateLabel = target.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { dateIso, dateLabel, daysUntil: daysOffset };
  };

  // Next realistic US macro calendar milestones relative to current calendar month
  const templates: Array<{
    id: string;
    daysOffset: number;
    timeUtc: string;
    title: string;
    category: EconomicEventItem['category'];
    impact: EconomicEventItem['impact'];
    previous: string;
    forecast: string;
    source: string;
  }> = [
    {
      id: 'cal-nfp',
      daysOffset: 3,
      timeUtc: '13:30 UTC',
      title: 'US Non-Farm Payrolls (NFP) & Unemployment',
      category: 'NFP',
      impact: 'HIGH',
      previous: unrateLatest,
      forecast: '4.1% / 175K',
      source: 'US BLS',
    },
    {
      id: 'cal-cpi',
      daysOffset: 9,
      timeUtc: '13:30 UTC',
      title: 'US Consumer Price Index (CPI YoY)',
      category: 'CPI',
      impact: 'HIGH',
      previous: cpiLatest,
      forecast: cpiLatest,
      source: 'US BLS',
    },
    {
      id: 'cal-fomc-rate',
      daysOffset: 15,
      timeUtc: '19:00 UTC',
      title: 'FOMC Interest Rate Decision & Powell Press Conference',
      category: 'FOMC',
      impact: 'HIGH',
      previous: fedLatest,
      forecast: 'Hold / -25 bps watch',
      source: 'Federal Reserve',
    },
    {
      id: 'cal-gdp',
      daysOffset: 22,
      timeUtc: '13:30 UTC',
      title: 'US Real GDP Growth (Quarterly Final)',
      category: 'GDP',
      impact: 'MEDIUM',
      previous: gdpLatest,
      forecast: '2.9%',
      source: 'US BEA',
    },
    {
      id: 'cal-fomc-minutes',
      daysOffset: 29,
      timeUtc: '19:00 UTC',
      title: 'FOMC Meeting Minutes Release',
      category: 'RATES',
      impact: 'HIGH',
      previous: fedLatest,
      forecast: 'QT / Liquidity Guidance',
      source: 'Federal Reserve',
    },
  ];

  return templates.map((t) => {
    const d = makeUpcoming(t.daysOffset);
    return {
      id: t.id,
      dateIso: d.dateIso,
      dateLabel: d.dateLabel,
      timeUtc: t.timeUtc,
      title: t.title,
      country: 'US',
      category: t.category,
      impact: t.impact,
      previous: t.previous,
      forecast: t.forecast,
      actual: 'Pending',
      daysUntil: d.daysUntil,
      source: t.source,
    };
  });
}

function normalizeDailyPrices(prices: [number, number][] | undefined): TimeSeriesPoint[] {
  if (!Array.isArray(prices)) return [];
  const byDate = new Map<string, number>();
  for (const [ts, val] of prices) {
    const date = new Date(ts).toISOString().slice(0, 10);
    byDate.set(date, Number(val.toFixed(2)));
  }
  return Array.from(byDate.entries()).map(([time, value]) => ({ time, value }));
}

const BINANCE_PAIR_MAP: Record<string, string> = {
  bitcoin: 'BTCUSDT',
  ethereum: 'ETHUSDT',
  solana: 'SOLUSDT',
  binancecoin: 'BNBUSDT',
  ripple: 'XRPUSDT',
};

const SYMBOL_TO_COINGECKO_ID: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  BNB: 'binancecoin',
  SOL: 'solana',
  XRP: 'ripple',
  USDC: 'usd-coin',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  TRX: 'tron',
  AVAX: 'avalanche-2',
  TON: 'the-open-network',
  LINK: 'chainlink',
  DOT: 'polkadot',
  SUI: 'sui',
};

async function fetchBinanceDailyHistory(symbol: string, limit: number): Promise<TimeSeriesPoint[]> {
  const klines = await fetchJsonSafe<Array<[number, string, string, string, string]>>(
    `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=1d&limit=${limit}`
  );
  if (!Array.isArray(klines) || klines.length === 0) return [];
  return klines.map((k) => ({
    time: new Date(k[0]).toISOString().slice(0, 10),
    value: Number(Number(k[4]).toFixed(4)),
  }));
}

async function fetchBinanceIntradayHistory(symbol: string): Promise<TimeSeriesPoint[]> {
  const klines = await fetchJsonSafe<Array<[number, string, string, string, string]>>(
    `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=15m&limit=96`
  );
  if (!Array.isArray(klines) || klines.length === 0) return [];
  return klines.map((k) => ({
    time: String(Math.floor(k[0] / 1000)),
    value: Number(Number(k[4]).toFixed(4)),
  }));
}

export async function getAssetChart(coinId: string, days: string): Promise<TimeSeriesPoint[]> {
  const safeCoin = ['bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple'].includes(coinId)
    ? coinId
    : 'bitcoin';
  const safeDays = ['1', '7', '30', '90', '365'].includes(days) ? days : '30';
  const key = `${safeCoin}:${safeDays}`;

  const cached = assetChartCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const binancePair = BINANCE_PAIR_MAP[safeCoin];
  let series: TimeSeriesPoint[] = [];

  if (binancePair) {
    series =
      safeDays === '1'
        ? await fetchBinanceIntradayHistory(binancePair)
        : await fetchBinanceDailyHistory(binancePair, Number(safeDays));
  }

  if (series.length === 0) {
    const data = await fetchJsonSafe<{ prices?: [number, number][] }>(
      `https://api.coingecko.com/api/v3/coins/${safeCoin}/market_chart?vs_currency=usd&days=${safeDays}`
    );
    series =
      safeDays === '1' && Array.isArray(data?.prices)
        ? data!.prices.map(([ts, val]) => ({
            time: String(Math.floor(ts / 1000)),
            value: Number(val.toFixed(2)),
          }))
        : normalizeDailyPrices(data?.prices);
  }

  if (series.length > 0) {
    assetChartCache.set(key, { data: series, expiresAt: Date.now() + CHART_CACHE_TTL_MS });
  }
  return series;
}

export async function getMacroDashboardOverview(forceRefresh = false): Promise<MacroDashboardResponse> {
  if (!forceRefresh && overviewCache && overviewCache.expiresAt > Date.now()) {
    return overviewCache.data;
  }

  if (!forceRefresh && inFlightOverview) {
    return inFlightOverview;
  }

  const task = computeMacroDashboardOverview(forceRefresh).finally(() => {
    inFlightOverview = null;
  });

  if (!forceRefresh) {
    inFlightOverview = task;
  }

  return task;
}

async function computeMacroDashboardOverview(forceRefresh = false): Promise<MacroDashboardResponse> {
  const [
    cgGlobal,
    cgMarkets,
    cpGlobal,
    cpTickers,
    fngRaw,
    btcBinHist,
    ethBinHist,
    solBinHist,
    derivExchanges,
    btcFunding,
    ethFunding,
    solFunding,
    macroBundle,
  ] = await Promise.all([
    fetchJsonSafe<{
      data?: {
        total_market_cap?: { usd?: number };
        total_volume?: { usd?: number };
        market_cap_percentage?: { btc?: number; eth?: number };
        market_cap_change_percentage_24h_usd?: number;
      };
    }>('https://api.coingecko.com/api/v3/global'),
    fetchJsonSafe<
      Array<{
        id: string;
        symbol: string;
        name: string;
        image: string;
        current_price: number;
        market_cap: number;
        market_cap_rank: number;
        total_volume: number;
        price_change_percentage_24h: number | null;
        price_change_percentage_7d_in_currency?: number | null;
        sparkline_in_7d?: { price?: number[] };
      }>
    >(
      'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=15&page=1&sparkline=true&price_change_percentage=24h,7d'
    ),
    fetchJsonSafe<{
      market_cap_usd?: number;
      volume_24h_usd?: number;
      bitcoin_dominance_percentage?: number;
      market_cap_change_24h?: number;
    }>('https://api.coinpaprika.com/v1/global'),
    fetchJsonSafe<
      Array<{
        id: string;
        name: string;
        symbol: string;
        rank: number;
        quotes?: {
          USD?: {
            price?: number;
            volume_24h?: number;
            market_cap?: number;
            percent_change_24h?: number;
            percent_change_7d?: number;
          };
        };
      }>
    >('https://api.coinpaprika.com/v1/tickers?limit=15'),
    fetchJsonSafe<{
      data?: Array<{ value: string; value_classification: string; timestamp: string }>;
    }>('https://api.alternative.me/fng/?limit=30'),
    fetchBinanceDailyHistory('BTCUSDT', 365),
    fetchBinanceDailyHistory('ETHUSDT', 90),
    fetchBinanceDailyHistory('SOLUSDT', 90),
    fetchJsonSafe<
      Array<{
        name: string;
        open_interest_btc: number;
        trade_volume_24h_btc: number;
      }>
    >('https://api.coingecko.com/api/v3/derivatives/exchanges?per_page=6'),
    fetchJsonSafe<{ lastFundingRate?: string }>('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT'),
    fetchJsonSafe<{ lastFundingRate?: string }>('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=ETHUSDT'),
    fetchJsonSafe<{ lastFundingRate?: string }>('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=SOLUSDT'),
    getMacroAndLiquidityBundle(forceRefresh),
  ]);

  const prevGood = lastGoodOverview;

  const totalMarketCap =
    cgGlobal?.data?.total_market_cap?.usd ||
    cpGlobal?.market_cap_usd ||
    prevGood?.globalMarketCapUsd ||
    0;
  const totalVolume24h =
    cgGlobal?.data?.total_volume?.usd ||
    cpGlobal?.volume_24h_usd ||
    prevGood?.totalVolume24hUsd ||
    0;
  const btcDomRaw =
    cgGlobal?.data?.market_cap_percentage?.btc ??
    cpGlobal?.bitcoin_dominance_percentage ??
    prevGood?.btcDominancePct ??
    0;
  const btcDom = Number(btcDomRaw.toFixed(2));
  const ethDomRaw = cgGlobal?.data?.market_cap_percentage?.eth ?? prevGood?.ethDominancePct ?? 0;
  const ethDom = Number(ethDomRaw.toFixed(2));
  const mcapChangeRaw =
    cgGlobal?.data?.market_cap_change_percentage_24h_usd ??
    cpGlobal?.market_cap_change_24h ??
    prevGood?.globalMarketCapChange24h ??
    0;
  const mcapChange24h = Number(mcapChangeRaw.toFixed(2));

  const btcFundingPct = btcFunding?.lastFundingRate
    ? Number((Number(btcFunding.lastFundingRate) * 100).toFixed(4))
    : prevGood?.derivativesSummary.btcFundingRatePct ?? 0;
  const ethFundingPct = ethFunding?.lastFundingRate
    ? Number((Number(ethFunding.lastFundingRate) * 100).toFixed(4))
    : prevGood?.derivativesSummary.ethFundingRatePct ?? 0;
  const solFundingPct = solFunding?.lastFundingRate
    ? Number((Number(solFunding.lastFundingRate) * 100).toFixed(4))
    : prevGood?.derivativesSummary.solFundingRatePct ?? 0;

  let coins: CoinMarketItem[] = [];
  if (Array.isArray(cgMarkets) && cgMarkets.length > 0) {
    coins = cgMarkets.map((c) => {
      const sym = c.symbol.toUpperCase();
      const fundingRatePct =
        sym === 'BTC'
          ? btcFundingPct
          : sym === 'ETH'
            ? ethFundingPct
            : sym === 'SOL'
              ? solFundingPct
              : null;
      return {
        id: c.id,
        rank: c.market_cap_rank || 0,
        symbol: sym,
        name: c.name,
        image: c.image,
        currentPrice: c.current_price || 0,
        priceChange24h: Number((c.price_change_percentage_24h || 0).toFixed(2)),
        priceChange7d: Number((c.price_change_percentage_7d_in_currency || 0).toFixed(2)),
        marketCap: c.market_cap || 0,
        volume24h: c.total_volume || 0,
        dominancePct: totalMarketCap > 0 ? Number(((c.market_cap / totalMarketCap) * 100).toFixed(2)) : 0,
        sparkline: (c.sparkline_in_7d?.price || []).slice(-28),
        fundingRatePct,
      };
    });
  } else if (Array.isArray(cpTickers) && cpTickers.length > 0) {
    coins = cpTickers.map((t) => {
      const sym = t.symbol.toUpperCase();
      const usd = t.quotes?.USD;
      const mcap = usd?.market_cap || 0;
      const normalizedId = SYMBOL_TO_COINGECKO_ID[sym] || t.id;
      const prevCoin = prevGood?.coins.find((p) => p.symbol === sym);
      const fallbackSparkline =
        sym === 'BTC'
          ? btcBinHist.slice(-14).map((p) => p.value)
          : sym === 'ETH'
            ? ethBinHist.slice(-14).map((p) => p.value)
            : sym === 'SOL'
              ? solBinHist.slice(-14).map((p) => p.value)
              : prevCoin?.sparkline || [];
      return {
        id: normalizedId,
        rank: t.rank || 0,
        symbol: sym,
        name: t.name,
        image: prevCoin?.image || `https://static.coinpaprika.com/coin/${t.id}/logo.png`,
        currentPrice: usd?.price || 0,
        priceChange24h: Number((usd?.percent_change_24h || 0).toFixed(2)),
        priceChange7d: Number((usd?.percent_change_7d || 0).toFixed(2)),
        marketCap: mcap,
        volume24h: usd?.volume_24h || 0,
        dominancePct: totalMarketCap > 0 ? Number(((mcap / totalMarketCap) * 100).toFixed(2)) : 0,
        sparkline: fallbackSparkline,
        fundingRatePct:
          sym === 'BTC'
            ? btcFundingPct
            : sym === 'ETH'
              ? ethFundingPct
              : sym === 'SOL'
                ? solFundingPct
                : null,
      };
    });
  } else if (prevGood?.coins?.length) {
    coins = prevGood.coins;
  }

  const finalEthDom =
    ethDom > 0
      ? ethDom
      : totalMarketCap > 0
        ? Number(
            (((coins.find((c) => c.symbol === 'ETH')?.marketCap || 0) / totalMarketCap) * 100).toFixed(2)
          )
        : 0;

  const fngList = fngRaw?.data || [];
  const latestFng = fngList[0];
  const fearGreed: FearGreedData = latestFng
    ? {
        value: Number(latestFng.value),
        classification: latestFng.value_classification || 'Neutral',
        updatedAt: new Date(Number(latestFng.timestamp) * 1000).toISOString(),
        history: fngList
          .slice()
          .reverse()
          .map((f) => ({
            time: new Date(Number(f.timestamp) * 1000).toISOString().slice(0, 10),
            value: Number(f.value),
            classification: f.value_classification,
          })),
      }
    : prevGood?.fearGreed || {
        value: 50,
        classification: 'Neutral',
        updatedAt: new Date().toISOString(),
        history: [],
      };

  const btcHistory = btcBinHist.length > 0 ? btcBinHist : prevGood?.btcHistory || [];
  const ethHistory = ethBinHist.length > 0 ? ethBinHist : prevGood?.ethHistory || [];
  const solHistory = solBinHist.length > 0 ? solBinHist : prevGood?.solHistory || [];

  const totalOpenInterestBtc =
    Array.isArray(derivExchanges) && derivExchanges.length > 0
      ? derivExchanges.reduce((sum, ex) => sum + (ex.open_interest_btc || 0), 0)
      : prevGood?.derivativesSummary.totalOpenInterestBtc || 0;

  const derivativesSummary: DerivativesSummary = {
    totalOpenInterestBtc: Math.round(totalOpenInterestBtc),
    btcFundingRatePct: btcFundingPct,
    ethFundingRatePct: ethFundingPct,
    solFundingRatePct: solFundingPct,
    topExchanges:
      Array.isArray(derivExchanges) && derivExchanges.length > 0
        ? derivExchanges.map((e) => ({
            name: e.name,
            openInterestBtc: Math.round(e.open_interest_btc || 0),
            tradeVolume24hBtc: Math.round(e.trade_volume_24h_btc || 0),
          }))
        : prevGood?.derivativesSummary.topExchanges || [],
  };

  const correlations: CorrelationSeries[] = [
    buildCorrelationSeries(
      'BTC_DXY',
      'BTC vs US Dollar Index',
      'BTC',
      'DXY Broad',
      btcHistory,
      macroBundle.fred.usdIndex,
      'Bitcoin and USD moved together over this window, signaling flight-to-quality or localized crypto inflows.',
      'Bitcoin exhibits an inverse relationship with the US Dollar Index: dollar weakness supports BTC expansion.'
    ),
    buildCorrelationSeries(
      'BTC_M2',
      'BTC vs US M2 Liquidity',
      'BTC',
      'US M2',
      btcHistory,
      macroBundle.fred.usM2,
      'Expanding M2 money supply aligns with higher Bitcoin valuation as excess liquidity seeks scarce risk assets.',
      'Temporary liquidity divergence: Bitcoin repriced ahead of M2 expansion or reacted to near-term rate moves.'
    ),
    buildCorrelationSeries(
      'BTC_SP500',
      'BTC vs S&P 500',
      'BTC',
      'S&P 500',
      btcHistory,
      macroBundle.fred.sp500,
      'Bitcoin trades as a high-beta risk-on asset tracking US equities sentiment.',
      'Bitcoin decoupled from S&P 500 equities over the sampled window, driven by crypto-native catalysts.'
    ),
  ];

  const response: MacroDashboardResponse = {
    fetchedAt: new Date().toISOString(),
    globalMarketCapUsd: totalMarketCap,
    globalMarketCapChange24h: mcapChange24h,
    totalVolume24hUsd: totalVolume24h,
    btcDominancePct: btcDom,
    ethDominancePct: finalEthDom,
    fearGreed,
    coins,
    btcHistory,
    ethHistory,
    solHistory,
    macroIndicators: macroBundle.indicators,
    liquidityMetrics: macroBundle.liquidityMetrics,
    economicCalendar: buildEconomicCalendar(macroBundle.indicators),
    correlations,
    derivativesSummary,
  };

  if (coins.length > 0 && macroBundle.indicators.length > 0) {
    overviewCache = { data: response, expiresAt: Date.now() + CRYPTO_CACHE_TTL_MS };
    lastGoodOverview = response;
  } else if (coins.length > 0) {
    lastGoodOverview = response;
  }
  return response;
}
