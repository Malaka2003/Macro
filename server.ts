import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import * as cheerio from 'cheerio';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AiEngineStatus,
  AnalyzedArticle,
  CustomAnalysisResponse,
  ImpactLevel,
  KeyMetric,
  MetricDirection,
  ModelVerdict,
  SentimentLabel,
  SiteFeedResponse,
} from './src/types.ts';
import { getAssetChart, getMacroDashboardOverview } from './backend/services/macroService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_SITE_URL = 'https://www.sltradingacademy.com/archive';
const TRADING_ECONOMICS_NEWS_URL = 'https://tradingeconomics.com/news';
const MAX_HTML_BYTES = 3 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 12000;
const ARTICLE_CACHE_TTL_MS = 30 * 60 * 1000;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

interface CacheEntry {
  article: AnalyzedArticle;
  expiresAt: number;
}

interface SiteAuthSession {
  token: string;
  baseHost: string;
  email: string;
  cookies: Map<string, string>;
  expiresAt: number;
}

interface DeepSeekUserSession {
  token: string;
  email: string;
  userToken?: string;
  cookies: Map<string, string>;
  expiresAt: number;
}

const articleCache = new Map<string, CacheEntry>();
const siteSessions = new Map<string, SiteAuthSession>();
const deepseekSessions = new Map<string, DeepSeekUserSession>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured. Please check your Settings > Secrets panel.'),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getDeepSeekEnvKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  if (!key || key === 'MY_DEEPSEEK_API_KEY') return null;
  return key;
}

function getDeepSeekSession(headerToken: string | undefined): DeepSeekUserSession | null {
  if (!headerToken) return null;
  const clean = headerToken.replace(/^Bearer\s+/i, '').trim();
  if (!clean) return null;
  const session = deepseekSessions.get(clean);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    deepseekSessions.delete(clean);
    return null;
  }
  return session;
}

function getAiStatus(dsSession: DeepSeekUserSession | null): AiEngineStatus {
  return {
    geminiReady: Boolean(process.env.GEMINI_API_KEY?.trim()),
    deepseekConfiguredViaEnv: Boolean(getDeepSeekEnvKey()),
    deepseekSessionConnected: Boolean(dsSession),
  };
}

function normalizeBaseHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function isSameSiteHost(targetHost: string, sessionBaseHost: string): boolean {
  const cleanTarget = normalizeBaseHost(targetHost);
  const cleanBase = normalizeBaseHost(sessionBaseHost);
  return cleanTarget === cleanBase || cleanTarget.endsWith(`.${cleanBase}`);
}

function getSessionFromAuthHeader(authHeader: string | undefined): SiteAuthSession | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = siteSessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    siteSessions.delete(token);
    return null;
  }
  return session;
}

function mergeSetCookies(jar: Map<string, string>, setCookieHeaders: string[]): void {
  for (const header of setCookieHeaders) {
    const firstPart = header.split(';')[0];
    const eqIdx = firstPart.indexOf('=');
    if (eqIdx > 0) {
      const name = firstPart.slice(0, eqIdx).trim();
      const val = firstPart.slice(eqIdx + 1).trim();
      if (name) {
        if (val === '' || header.toLowerCase().includes('max-age=0')) {
          jar.delete(name);
        } else {
          jar.set(name, val);
        }
      }
    }
  }
}

function serializeCookieJar(jar: Map<string, string>): string {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fe80:') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.') ||
      normalized.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw Object.assign(new Error('Please enter a valid http:// or https:// website URL.'), {
      statusCode: 400,
    });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw Object.assign(new Error('Only http:// and https:// URLs are supported.'), {
      statusCode: 400,
    });
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw Object.assign(new Error('Local or private hostnames are not permitted.'), {
      statusCode: 400,
    });
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw Object.assign(new Error('Private or reserved IP addresses are not permitted.'), {
        statusCode: 400,
      });
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      throw Object.assign(new Error('Target host resolves to a restricted network address.'), {
        statusCode: 400,
      });
    }
  } catch (err) {
    if ((err as { statusCode?: number }).statusCode === 400) {
      throw err;
    }
    throw Object.assign(new Error(`Could not resolve domain "${host}".`), {
      statusCode: 400,
    });
  }

  return parsed;
}

interface SafeFetchOptions {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
  session?: SiteAuthSession | null;
  transientJar?: Map<string, string>;
  allowRedirectErrors?: boolean;
}

async function safeFetchText(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<{ finalUrl: string; status: number; text: string; contentType: string }> {
  let currentUrl = (await validateExternalUrl(rawUrl)).toString();
  let currentMethod = options.method || 'GET';
  let currentBody = options.body;

  for (let redirects = 0; redirects < 6; redirects++) {
    const parsedCurrent = new URL(currentUrl);
    const reqHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml,text/xml,application/json;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9,si;q=0.8',
      ...(options.headers || {}),
    };

    if (options.transientJar && options.transientJar.size > 0) {
      reqHeaders.Cookie = serializeCookieJar(options.transientJar);
    } else if (options.session && isSameSiteHost(parsedCurrent.hostname, options.session.baseHost)) {
      const cookieHeader = serializeCookieJar(options.session.cookies);
      if (cookieHeader) {
        reqHeaders.Cookie = cookieHeader;
      }
    }

    const res = await fetch(currentUrl, {
      method: currentMethod,
      body: currentMethod === 'POST' ? currentBody : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: reqHeaders,
    });

    const setCookies =
      typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    if (setCookies.length > 0) {
      if (options.transientJar) {
        mergeSetCookies(options.transientJar, setCookies);
      }
      if (options.session && isSameSiteHost(parsedCurrent.hostname, options.session.baseHost)) {
        mergeSetCookies(options.session.cookies, setCookies);
      }
    }

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw Object.assign(new Error('Upstream site returned an invalid redirect.'), { statusCode: 502 });
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await validateExternalUrl(nextUrl)).toString();
      if (res.status === 301 || res.status === 302 || res.status === 303) {
        currentMethod = 'GET';
        currentBody = undefined;
      }
      continue;
    }

    if (!res.ok && !options.allowRedirectErrors) {
      throw Object.assign(
        new Error(`Target site responded with status ${res.status} (${res.statusText || 'Error'}).`),
        { statusCode: 502 }
      );
    }

    const contentType = res.headers.get('content-type') || 'text/html';
    const reader = res.body?.getReader();
    if (!reader) {
      const text = await res.text();
      return { finalUrl: currentUrl, status: res.status, text: text.slice(0, MAX_HTML_BYTES), contentType };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_HTML_BYTES) {
          chunks.push(value.slice(0, Math.max(0, value.byteLength - (totalBytes - MAX_HTML_BYTES))));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }

    const decoder = new TextDecoder('utf-8', { fatal: false });
    const text = decoder.decode(Buffer.concat(chunks));
    return { finalUrl: currentUrl, status: res.status, text, contentType };
  }

  throw Object.assign(new Error('Too many redirects while fetching target site.'), { statusCode: 502 });
}

function sanitizeImageUrl(raw: string | null | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw, baseUrl);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

interface RawScrapedPost {
  url: string;
  sourceName: string;
  title: string;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  excerpt: string;
  bodyText: string;
}

function cleanArticleText(raw: string): string {
  return raw
    .replace(/\u200B/g, '')
    .replace(/In partnership with[\s\S]{0,420}?(Book a demo[^.]*\.)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function scrapeBeehiivPost(
  postUrl: string,
  fallbackTitle: string,
  sourceName: string,
  session?: SiteAuthSession | null
): Promise<RawScrapedPost | null> {
  try {
    const { finalUrl, text: html } = await safeFetchText(postUrl, { session });
    const $ = cheerio.load(html);

    let title = fallbackTitle;
    let description = '';
    let publishedAt: string | null = null;
    let thumbnailUrl: string | null = null;

    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const parsed = JSON.parse($(el).text()) as Record<string, unknown>;
        if (parsed['@type'] === 'Article' || parsed['@type'] === 'NewsArticle' || parsed['@type'] === 'BlogPosting') {
          if (typeof parsed.headline === 'string' && parsed.headline.trim()) {
            title = parsed.headline.trim();
          }
          if (typeof parsed.description === 'string' && parsed.description.trim()) {
            description = parsed.description.trim();
          }
          if (typeof parsed.datePublished === 'string') {
            publishedAt = parsed.datePublished;
          }
          const img = parsed.image as Record<string, unknown> | string | undefined;
          if (typeof img === 'string') {
            thumbnailUrl = sanitizeImageUrl(img, finalUrl);
          } else if (img && typeof img.url === 'string') {
            thumbnailUrl = sanitizeImageUrl(img.url, finalUrl);
          }
        }
      } catch {
        // ignore invalid JSON-LD blocks
      }
    });

    if (!title) {
      title =
        $('meta[property="og:title"]').attr('content')?.trim() ||
        $('h1').first().text().trim() ||
        $('title').text().trim() ||
        'Untitled Post';
    }
    if (!description) {
      description = $('meta[property="og:description"]').attr('content')?.trim() || '';
    }
    if (!thumbnailUrl) {
      thumbnailUrl = sanitizeImageUrl($('meta[property="og:image"]').attr('content'), finalUrl);
    }

    const contentBlock = $('#content-blocks');
    let bodyText = '';
    if (contentBlock.length) {
      contentBlock.find('style, script, noscript, iframe, form').remove();
      contentBlock.find('div').each((_, div) => {
        const txt = $(div).text().trim();
        if (txt.startsWith('In partnership with') && txt.length < 700) {
          $(div).remove();
        }
      });
      bodyText = cleanArticleText(contentBlock.text());
    } else {
      $('script, style, nav, footer, header, noscript').remove();
      const articleEl = $('article, main').first();
      bodyText = cleanArticleText((articleEl.length ? articleEl : $('body')).text());
    }

    const combinedBody = bodyText.slice(0, 6500);
    const excerpt = description || combinedBody.slice(0, 260);

    return {
      url: finalUrl,
      sourceName,
      title,
      publishedAt,
      thumbnailUrl,
      excerpt,
      bodyText: combinedBody || excerpt,
    };
  } catch {
    return null;
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;

  async function runWorker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

function parseRssFeed(xml: string, baseUrl: string): { siteTitle: string; posts: RawScrapedPost[] } {
  const $ = cheerio.load(xml, { xmlMode: true });
  const siteTitle = $('channel > title').first().text().trim() || $('feed > title').first().text().trim() || 'RSS Feed';
  const posts: RawScrapedPost[] = [];

  const items = $('item').length ? $('item') : $('entry');
  items.each((_, el) => {
    if (posts.length >= 12) return;
    const item = $(el);
    const title = item.find('title').first().text().trim();
    const link =
      item.find('link').first().attr('href') ||
      item.find('link').first().text().trim() ||
      baseUrl;
    const pubDate =
      item.find('pubDate').first().text().trim() ||
      item.find('published').first().text().trim() ||
      item.find('updated').first().text().trim() ||
      null;
    const rawDesc =
      item.find('content\\:encoded').first().text() ||
      item.find('description').first().text() ||
      item.find('summary').first().text() ||
      item.find('content').first().text() ||
      '';
    const cleanDesc = cleanArticleText(cheerio.load(rawDesc).text());

    let safeUrl = baseUrl;
    try {
      const u = new URL(link, baseUrl);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        safeUrl = u.toString();
      }
    } catch {
      safeUrl = baseUrl;
    }

    if (title) {
      posts.push({
        url: safeUrl,
        sourceName: siteTitle,
        title,
        publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
        thumbnailUrl: null,
        excerpt: cleanDesc.slice(0, 260),
        bodyText: cleanDesc.slice(0, 5000) || title,
      });
    }
  });

  return { siteTitle, posts };
}

function getCacheKey(url: string, session: SiteAuthSession | null, hasDeepSeek: boolean): string {
  const scope = session ? `auth:${session.baseHost}:${session.email}` : 'public';
  const aiScope = hasDeepSeek ? 'dual' : 'gemini';
  return `${scope}::${aiScope}::${url}`;
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      const delayMs = 700 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastErr;
}

// Specialized Crypto-Only Scraper for TradingEconomics (combines direct live quotes + Search Grounding on tradingeconomics.com/news)
async function scrapeTradingEconomicsCrypto(
  session: SiteAuthSession | null
): Promise<{ siteUrl: string; siteTitle: string; hasMore: boolean; posts: RawScrapedPost[] }> {
  const posts: RawScrapedPost[] = [];
  const todayStr = new Date().toISOString().slice(0, 10);

  // 1. Direct fetch of TradingEconomics live crypto & crypto-moving US macro pages
  const assetPages = [
    { url: 'https://tradingeconomics.com/btcusd:cur', titleFallback: 'Bitcoin (BTCUSD) Market Brief & Outlook' },
    { url: 'https://tradingeconomics.com/ethusd:cur', titleFallback: 'Ethereum (ETHUSD) Market Brief & Outlook' },
    { url: 'https://tradingeconomics.com/united-states/interest-rate', titleFallback: 'US Federal Reserve Interest Rate (Crypto Liquidity Impact)' },
    { url: 'https://tradingeconomics.com/united-states/inflation-cpi', titleFallback: 'US Inflation Rate CPI (Crypto Macro Driver)' },
  ];

  const livePages = await mapWithConcurrency(assetPages, 2, async (item) => {
    try {
      const { finalUrl, text: html } = await safeFetchText(item.url, { session });
      const $ = cheerio.load(html);
      $('script, style, nav, footer, noscript').remove();
      const metaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
      const rawText = cleanArticleText($('main, #ctl00_ContentPlaceHolder1_ctl00_Panel1, body').first().text());
      const btcMatch = rawText.match(/(Exchange Rate[\s\S]{0,900})|((Bitcoin|Ether|Federal Reserve|Consumer Price|Inflation)[\s\S]{0,800})/i);
      const narrative = btcMatch ? btcMatch[0] : rawText.slice(0, 900);
      const combined = `${metaDesc} ${narrative}`.trim();

      return {
        url: finalUrl,
        sourceName: 'TradingEconomics Crypto',
        title: item.titleFallback,
        publishedAt: new Date().toISOString(),
        thumbnailUrl: null,
        excerpt: metaDesc || combined.slice(0, 240),
        bodyText: combined.slice(0, 1800),
      } as RawScrapedPost;
    } catch {
      return null;
    }
  });

  for (const p of livePages) {
    if (p && p.bodyText.length > 40) {
      posts.push(p);
    }
  }

  // 2. Fetch latest crypto & crypto-relevant macro news from tradingeconomics.com/news via Gemini Search Grounding
  try {
    const ai = getGeminiClient();
    const searchRes = await generateWithRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Search TradingEconomics (site:tradingeconomics.com) for today's (${todayStr}) and most recent breaking news items on tradingeconomics.com/news that specifically relate to or directly impact CRYPTOCURRENCY markets (Bitcoin, Ethereum, crypto regulation, Spot ETFs, Federal Reserve rate decisions, US CPI/PCE inflation, US Jobs/NFP, US 10Y Treasury yields, or USD/DXY).
Exclude unrelated regional news (like agriculture, lumber, soybeans, local European retail sales, etc.).

Return a JSON array (ONLY raw JSON, no markdown fences) of up to 6 distinct crypto-relevant news items with keys:
- "title": string (concise TradingEconomics headline)
- "summary": string (2-3 factual sentences with exact numbers/dates from the TradingEconomics news report)
- "publishedAt": string (ISO date or YYYY-MM-DD)
- "url": string (exact tradingeconomics.com URL if known, otherwise https://tradingeconomics.com/news/crypto)`,
          config: {
            tools: [{ googleSearch: {} }],
          },
        }),
      2
    );

    const groundingChunks = searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const groundedUrls = groundingChunks
      .map((c) => c.web?.uri)
      .filter((u): u is string => Boolean(u && u.includes('tradingeconomics.com')));

    const rawText = (searchRes.text || '').trim();
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const items = JSON.parse(jsonMatch[0]) as Array<{
        title?: string;
        summary?: string;
        publishedAt?: string;
        url?: string;
      }>;

      items.slice(0, 6).forEach((item, idx) => {
        if (!item.title || !item.summary) return;
        let itemUrl = item.url && item.url.startsWith('http') ? item.url : groundedUrls[idx] || 'https://tradingeconomics.com/news/crypto';
        try {
          const u = new URL(itemUrl);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') {
            itemUrl = 'https://tradingeconomics.com/news/crypto';
          }
        } catch {
          itemUrl = 'https://tradingeconomics.com/news/crypto';
        }

        const parsedDate = item.publishedAt ? new Date(item.publishedAt) : new Date();
        const safeIso = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();

        posts.push({
          url: `${itemUrl}${itemUrl.includes('#') ? '' : `#te-${idx}`}`,
          sourceName: 'TradingEconomics News (Crypto)',
          title: item.title.trim(),
          publishedAt: safeIso,
          thumbnailUrl: null,
          excerpt: item.summary.trim().slice(0, 260),
          bodyText: `${item.title.trim()}. ${item.summary.trim()}`,
        });
      });
    }
  } catch {
    // If Search Grounding fails transiently, live TradingEconomics BTC/ETH pages still populate
  }

  return {
    siteUrl: TRADING_ECONOMICS_NEWS_URL,
    siteTitle: 'TradingEconomics · Crypto News',
    hasMore: false,
    posts,
  };
}

async function scrapeTargetSite(
  rawSiteUrl: string,
  page: number,
  session: SiteAuthSession | null
): Promise<{ siteUrl: string; siteTitle: string; hasMore: boolean; posts: RawScrapedPost[] }> {
  const validated = await validateExternalUrl(rawSiteUrl);
  if (normalizeBaseHost(validated.hostname).includes('tradingeconomics.com')) {
    return scrapeTradingEconomicsCrypto(session);
  }

  const urlWithPage = new URL(validated.toString());
  if (page > 1 && !urlWithPage.searchParams.has('page')) {
    urlWithPage.searchParams.set('page', String(page));
  }

  const { finalUrl, text: payload, contentType } = await safeFetchText(urlWithPage.toString(), { session });

  if (
    contentType.includes('xml') ||
    payload.trimStart().startsWith('<?xml') ||
    payload.trimStart().startsWith('<rss') ||
    payload.trimStart().startsWith('<feed')
  ) {
    const parsed = parseRssFeed(payload, finalUrl);
    return {
      siteUrl: finalUrl,
      siteTitle: parsed.siteTitle,
      hasMore: false,
      posts: parsed.posts,
    };
  }

  const $ = cheerio.load(payload);
  const siteTitle =
    $('meta[property="og:site_name"]').attr('content')?.trim() ||
    $('title').text().trim() ||
    new URL(finalUrl).hostname;

  const postCandidates = new Map<string, { url: string; title: string; thumbnailUrl: string | null }>();
  $('a[href*="/p/"]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    try {
      const abs = new URL(href, finalUrl);
      if ((abs.protocol === 'https:' || abs.protocol === 'http:') && abs.pathname.includes('/p/')) {
        const cleanUrl = `${abs.origin}${abs.pathname}`;
        if (!postCandidates.has(cleanUrl)) {
          const ariaLabel = $(el).attr('aria-label')?.trim();
          const textLabel = $(el).text().replace(/\s+/g, ' ').trim();
          const imgSrc = $(el).find('img').first().attr('src');
          postCandidates.set(cleanUrl, {
            url: cleanUrl,
            title: ariaLabel || textLabel || abs.pathname.split('/').pop() || 'Market Brief',
            thumbnailUrl: sanitizeImageUrl(imgSrc, finalUrl),
          });
        }
      }
    } catch {
      // ignore invalid URLs
    }
  });

  if (postCandidates.size > 0) {
    const candidates = Array.from(postCandidates.values()).slice(0, 10);
    const hasMore =
      payload.includes(`page=${page + 1}`) ||
      candidates.length >= 10 ||
      $('a[href*="page="]').length > 0;

    const fetchedPosts = await mapWithConcurrency(candidates, 4, async (cand) => {
      const fullPost = await scrapeBeehiivPost(cand.url, cand.title, siteTitle, session);
      if (fullPost) {
        if (!fullPost.thumbnailUrl && cand.thumbnailUrl) {
          fullPost.thumbnailUrl = cand.thumbnailUrl;
        }
        return fullPost;
      }
      return {
        url: cand.url,
        sourceName: siteTitle,
        title: cand.title,
        publishedAt: null,
        thumbnailUrl: cand.thumbnailUrl,
        excerpt: cand.title,
        bodyText: cand.title,
      } as RawScrapedPost;
    });

    return {
      siteUrl: finalUrl,
      siteTitle,
      hasMore,
      posts: fetchedPosts,
    };
  }

  const genericPosts = new Map<string, RawScrapedPost>();
  $('article, [class*="post"], [class*="article"], [class*="news"], main li').each((_, el) => {
    if (genericPosts.size >= 10) return;
    const block = $(el);
    const linkEl = block.find('a[href]').first();
    const heading = block.find('h1, h2, h3, h4').first().text().trim() || linkEl.text().trim();
    const href = linkEl.attr('href');
    if (!heading || heading.length < 12) return;
    let absUrl = finalUrl;
    if (href) {
      try {
        const u = new URL(href, finalUrl);
        if (u.protocol === 'http:' || u.protocol === 'https:') {
          absUrl = u.toString();
        }
      } catch {
        absUrl = finalUrl;
      }
    }
    const key = `${absUrl}::${heading.slice(0, 40)}`;
    if (!genericPosts.has(key)) {
      const desc = cleanArticleText(block.find('p').text()).slice(0, 500);
      const timeAttr = block.find('time').first().attr('datetime') || null;
      const imgSrc = sanitizeImageUrl(block.find('img').first().attr('src'), finalUrl);
      genericPosts.set(key, {
        url: absUrl,
        sourceName: siteTitle,
        title: heading,
        publishedAt: timeAttr,
        thumbnailUrl: imgSrc,
        excerpt: desc || heading,
        bodyText: `${heading}. ${desc}`.trim(),
      });
    }
  });

  if (genericPosts.size === 0) {
    $('script, style, nav, footer, noscript').remove();
    const pageText = cleanArticleText($('main, article, body').first().text()).slice(0, 6000);
    if (pageText.length > 40) {
      genericPosts.set(finalUrl, {
        url: finalUrl,
        sourceName: siteTitle,
        title: siteTitle,
        publishedAt: new Date().toISOString(),
        thumbnailUrl: sanitizeImageUrl($('meta[property="og:image"]').attr('content'), finalUrl),
        excerpt: pageText.slice(0, 260),
        bodyText: pageText,
      });
    }
  }

  return {
    siteUrl: finalUrl,
    siteTitle,
    hasMore: false,
    posts: Array.from(genericPosts.values()),
  };
}

const VALID_SENTIMENTS: SentimentLabel[] = ['BULLISH', 'BEARISH', 'MIXED', 'NEUTRAL'];
const VALID_IMPACTS: ImpactLevel[] = ['HIGH', 'MEDIUM', 'LOW'];
const VALID_DIRECTIONS: MetricDirection[] = ['UP', 'DOWN', 'FLAT'];

function normalizeSentiment(val: unknown): SentimentLabel {
  const s = String(val || '').toUpperCase();
  return VALID_SENTIMENTS.includes(s as SentimentLabel) ? (s as SentimentLabel) : 'NEUTRAL';
}

function normalizeImpact(val: unknown): ImpactLevel {
  const s = String(val || '').toUpperCase();
  return VALID_IMPACTS.includes(s as ImpactLevel) ? (s as ImpactLevel) : 'MEDIUM';
}

function normalizeMetrics(raw: unknown): KeyMetric[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 6)
    .map((m) => {
      const rec = m as Record<string, unknown>;
      const dir = String(rec.direction || 'FLAT').toUpperCase();
      return {
        label: String(rec.label || '').trim().slice(0, 40),
        value: String(rec.value || '').trim().slice(0, 40),
        direction: VALID_DIRECTIONS.includes(dir as MetricDirection) ? (dir as MetricDirection) : 'FLAT',
      };
    })
    .filter((m) => m.label && m.value);
}

interface GeminiBatchItem {
  index: number;
  isCryptoRelevant: boolean;
  sentiment: string;
  confidence: number;
  impact: string;
  assets: string[];
  headlineEn: string;
  summarySi: string;
  summaryEn: string;
  bullishFactors: string[];
  bearishFactors: string[];
  keyMetrics: KeyMetric[];
}

interface DeepSeekBatchItem {
  index: number;
  sentiment: string;
  confidence: number;
  summary: string;
}

async function callDeepSeekBatch(
  posts: RawScrapedPost[],
  dsSession: DeepSeekUserSession | null
): Promise<Map<number, DeepSeekBatchItem> | null> {
  const envKey = getDeepSeekEnvKey();
  if (!envKey && !dsSession) return null;

  const promptItems = posts.map((p, idx) => ({
    index: idx,
    title: p.title,
    content: p.bodyText.slice(0, 900),
  }));

  const systemMsg =
    'You are a crypto & macro market sentiment analyst. Output ONLY a JSON object with key "results" containing an array of objects: { "index": number, "sentiment": "BULLISH"|"BEARISH"|"MIXED"|"NEUTRAL", "confidence": integer 50-99, "summary": string (1-2 concise sentences explaining why) }.';

  try {
    if (envKey) {
      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${envKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemMsg },
            { role: 'user', content: JSON.stringify(promptItems) },
          ],
          temperature: 0.1,
        }),
      });

      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) return null;
      const parsed = JSON.parse(content) as { results?: DeepSeekBatchItem[] };
      const map = new Map<number, DeepSeekBatchItem>();
      for (const item of parsed.results || []) {
        map.set(item.index, item);
      }
      return map;
    }

    if (dsSession && dsSession.userToken) {
      // Attempt session-authenticated DeepSeek chat completion if user connected a chat.deepseek.com session
      const res = await fetch('https://chat.deepseek.com/api/v0/chat/completion', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dsSession.userToken}`,
          ...(dsSession.cookies.size > 0 ? { Cookie: serializeCookieJar(dsSession.cookies) } : {}),
        },
        body: JSON.stringify({
          prompt: `${systemMsg}\n\n${JSON.stringify(promptItems)}`,
        }),
      });
      if (!res.ok) return null;
      const txt = await res.text();
      const jsonMatch = txt.match(/\{[\s\S]*"results"[\s\S]*\}/);
      if (!jsonMatch) return null;
      const parsed = JSON.parse(jsonMatch[0]) as { results?: DeepSeekBatchItem[] };
      const map = new Map<number, DeepSeekBatchItem>();
      for (const item of parsed.results || []) {
        map.set(item.index, item);
      }
      return map;
    }
  } catch {
    return null;
  }

  return null;
}

async function analyzeBatchDualEngine(
  posts: RawScrapedPost[],
  cryptoFilterOnly: boolean,
  dsSession: DeepSeekUserSession | null
): Promise<AnalyzedArticle[]> {
  if (posts.length === 0) return [];
  const ai = getGeminiClient();

  const promptPayload = posts.map((p, idx) => ({
    index: idx,
    source: p.sourceName,
    title: p.title,
    publishedAt: p.publishedAt,
    content: p.bodyText.slice(0, 1100),
  }));

  const buildRequest = (modelName: string, includeThinking: boolean) => ({
    model: modelName,
    contents: `Analyze these ${posts.length} financial/trading news items (Sinhala, English, or mixed).
For EACH item (matching its exact "index"), classify whether it is BULLISH, BEARISH, MIXED, or NEUTRAL for crypto/financial markets.

Also set "isCryptoRelevant":
- true if the item is about crypto (BTC, ETH, altcoins, ETFs, crypto exchanges) OR major crypto-moving US/global macro catalysts (Fed rate hikes/cuts, US CPI/PCE, Jobs/NFP, Treasury yields, Nasdaq/risk-on/risk-off).
- false if it is unrelated local/commodity news (e.g. soybeans, wheat, lumber, local country housing/retail unrelated to crypto).

Classification rules:
- BULLISH: Rallies, ETF inflows, positive macro catalysts, breakouts, net positive drivers.
- BEARISH: Price drops/crashes, ETF outflows, forced selling, hawkish Fed hikes, liquidations, negative data.
- MIXED: Conflicting signals (e.g., stocks rally while BTC drops).
- NEUTRAL: Educational or balanced wait-and-see outlook.

For each item return:
- isCryptoRelevant: boolean
- confidence: integer 50 to 99
- impact: HIGH, MEDIUM, or LOW
- assets: up to 5 tickers (e.g. BTC, ETH, NASDAQ, MSTR)
- headlineEn: concise English translation of headline
- summarySi: 2 clear sentences in natural Sinhala explaining if this news is Bullish or Bearish and why
- summaryEn: 2 clear sentences in English explaining the Bullish/Bearish verdict and drivers
- bullishFactors: 1-3 short bullish drivers from text (empty array if none)
- bearishFactors: 1-3 short bearish risks from text (empty array if none)
- keyMetrics: up to 4 key prices/percentages/flows from text

Items:
${JSON.stringify(promptPayload)}`,
    config: {
      ...(includeThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
      systemInstruction:
        'You are an institutional crypto and macro market analyst fluent in Sinhala and English. Never invent facts not in the provided text. Output valid JSON matching the schema.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            index: { type: Type.INTEGER },
            isCryptoRelevant: { type: Type.BOOLEAN },
            sentiment: { type: Type.STRING, description: 'BULLISH, BEARISH, MIXED, or NEUTRAL' },
            confidence: { type: Type.INTEGER },
            impact: { type: Type.STRING, description: 'HIGH, MEDIUM, or LOW' },
            assets: { type: Type.ARRAY, items: { type: Type.STRING } },
            headlineEn: { type: Type.STRING },
            summarySi: { type: Type.STRING },
            summaryEn: { type: Type.STRING },
            bullishFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            bearishFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyMetrics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  direction: { type: Type.STRING, description: 'UP, DOWN, or FLAT' },
                },
                required: ['label', 'value', 'direction'],
              },
            },
          },
          required: [
            'index',
            'isCryptoRelevant',
            'sentiment',
            'confidence',
            'impact',
            'assets',
            'headlineEn',
            'summarySi',
            'summaryEn',
            'bullishFactors',
            'bearishFactors',
            'keyMetrics',
          ],
        },
      },
    },
  });

  const geminiPromise = (async () => {
    try {
      return await generateWithRetry(() => ai.models.generateContent(buildRequest('gemini-4-hydrogen', true)), 2);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED')
      ) {
        return await generateWithRetry(() => ai.models.generateContent(buildRequest('gemini-3.1-flash-lite', false)), 2);
      }
      throw err;
    }
  })();

  const deepSeekPromise = callDeepSeekBatch(posts, dsSession);
  const [geminiRes, deepSeekMap] = await Promise.all([geminiPromise, deepSeekPromise]);

  const rawText = (geminiRes.text ?? '[]').trim();
  let parsed: GeminiBatchItem[];
  try {
    parsed = JSON.parse(rawText) as GeminiBatchItem[];
  } catch {
    throw Object.assign(new Error('Failed to parse structured sentiment output from Gemini.'), {
      statusCode: 502,
    });
  }

  const byIndex = new Map<number, GeminiBatchItem>();
  for (const item of parsed) {
    byIndex.set(item.index, item);
  }

  const nowIso = new Date().toISOString();
  const analyzedList: AnalyzedArticle[] = [];

  posts.forEach((post, idx) => {
    const g = byIndex.get(idx);
    if (cryptoFilterOnly && g && g.isCryptoRelevant === false) {
      return;
    }

    const gSentiment = normalizeSentiment(g?.sentiment);
    const gConfidence = Math.max(0, Math.min(100, Number(g?.confidence ?? 70)));
    const verdicts: ModelVerdict[] = [
      {
        provider: 'Gemini',
        model: 'gemini-4-hydrogen',
        sentiment: gSentiment,
        confidence: gConfidence,
        summary: (g?.summaryEn || post.excerpt).trim(),
      },
    ];

    let finalSentiment = gSentiment;
    let finalConfidence = gConfidence;
    let consensusStatus: AnalyzedArticle['consensusStatus'] = 'SINGLE_ENGINE';

    const ds = deepSeekMap?.get(idx);
    if (ds) {
      const dsSentiment = normalizeSentiment(ds.sentiment);
      const dsConfidence = Math.max(0, Math.min(100, Number(ds.confidence ?? 70)));
      verdicts.push({
        provider: 'DeepSeek',
        model: 'deepseek-chat',
        sentiment: dsSentiment,
        confidence: dsConfidence,
        summary: (ds.summary || '').trim(),
      });

      if (dsSentiment === gSentiment) {
        consensusStatus = 'DUAL_AGREE';
        finalSentiment = gSentiment;
        finalConfidence = Math.min(99, Math.round((gConfidence + dsConfidence) / 2) + 4);
      } else {
        consensusStatus = 'DUAL_DIVERGE';
        if (
          (gSentiment === 'BULLISH' && dsSentiment === 'BEARISH') ||
          (gSentiment === 'BEARISH' && dsSentiment === 'BULLISH')
        ) {
          finalSentiment = 'MIXED';
        } else {
          finalSentiment = gConfidence >= dsConfidence ? gSentiment : dsSentiment;
        }
        finalConfidence = Math.max(50, Math.round((gConfidence + dsConfidence) / 2) - 8);
      }
    }

    analyzedList.push({
      id: `${post.url}::${idx}`,
      url: post.url,
      sourceName: post.sourceName,
      title: post.title,
      headlineEn: (g?.headlineEn || post.title).trim(),
      publishedAt: post.publishedAt,
      thumbnailUrl: post.thumbnailUrl,
      excerpt: post.excerpt,
      bodyText: post.bodyText,
      sentiment: finalSentiment,
      confidence: finalConfidence,
      impact: normalizeImpact(g?.impact),
      assets: Array.isArray(g?.assets)
        ? g.assets.map((a) => String(a).trim()).filter(Boolean).slice(0, 6)
        : [],
      summarySi: (g?.summarySi || '').trim(),
      summaryEn: (g?.summaryEn || post.excerpt).trim(),
      bullishFactors: Array.isArray(g?.bullishFactors)
        ? g.bullishFactors.map((f) => String(f).trim()).filter(Boolean).slice(0, 5)
        : [],
      bearishFactors: Array.isArray(g?.bearishFactors)
        ? g.bearishFactors.map((f) => String(f).trim()).filter(Boolean).slice(0, 5)
        : [],
      keyMetrics: normalizeMetrics(g?.keyMetrics),
      modelVerdicts: verdicts,
      consensusStatus,
      analyzedAt: nowIso,
    });
  });

  return analyzedList;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const e = err as { statusCode?: number; status?: number; message?: string };
  let status = e.statusCode || e.status || 500;
  let msg = e.message || 'An unexpected server error occurred.';

  if (msg.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(msg) as { error?: { code?: number; message?: string } };
      if (parsed.error?.message) {
        msg = parsed.error.message;
      }
      if (parsed.error?.code) {
        status = parsed.error.code;
      }
    } catch {
      // keep original message
    }
  }

  if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || status === 403) {
    return {
      status: 403,
      message: 'Gemini API key error. Please verify your API key in the Settings > Secrets panel.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try syncing again.',
    };
  }
  if (status === 503 || msg.includes('high demand') || msg.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'The analysis model is temporarily busy due to high demand. Please click Retry in a moment.',
    };
  }
  return { status, message: msg };
}

function parseRawCookieString(rawCookie: string): Map<string, string> {
  const jar = new Map<string, string>();
  for (const part of rawCookie.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const name = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      if (name && val) {
        jar.set(name, val);
      }
    }
  }
  return jar;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/ai-status', (req, res) => {
    const dsSession = getDeepSeekSession(req.headers['x-deepseek-session'] as string | undefined);
    res.json(getAiStatus(dsSession));
  });

  app.get('/api/macro/overview', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const overview = await getMacroDashboardOverview(forceRefresh);
      res.json(overview);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/macro/chart', async (req, res) => {
    try {
      const coinId = String(req.query.coin || 'bitcoin');
      const days = String(req.query.days || '30');
      const series = await getAssetChart(coinId, days);
      res.json({ coin: coinId, days, series });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // DeepSeek Account Session Connection
  app.post('/api/deepseek-auth/connect', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        email?: string;
        password?: string;
        userToken?: string;
        cookieHeader?: string;
      };
      const email = (body.email || '').trim();
      const password = body.password || '';
      const userToken = (body.userToken || '').trim();
      const cookieHeader = (body.cookieHeader || '').trim();

      if (userToken || cookieHeader) {
        const token = crypto.randomBytes(32).toString('hex');
        deepseekSessions.set(token, {
          token,
          email: email || 'DeepSeek Account',
          userToken: userToken || undefined,
          cookies: cookieHeader ? parseRawCookieString(cookieHeader) : new Map(),
          expiresAt: Date.now() + SESSION_TTL_MS,
        });
        return res.json({
          sessionToken: token,
          email: email || 'DeepSeek Account',
          mode: 'SESSION',
        });
      }

      if (!email || !password) {
        return res.status(400).json({
          error: 'Provide your DeepSeek email & password, or paste your DeepSeek session token.',
        });
      }

      const jar = new Map<string, string>();
      const loginRes = await safeFetchText('https://chat.deepseek.com/api/v0/users/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          device_id: crypto.randomUUID(),
          os: 'web',
        }),
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://chat.deepseek.com',
          Referer: 'https://chat.deepseek.com/sign_in',
        },
        transientJar: jar,
        allowRedirectErrors: true,
      });

      if (loginRes.status === 403 || loginRes.text.includes('Just a moment') || loginRes.text.includes('cf-turnstile')) {
        return res.status(403).json({
          requiresBrowserLogin: true,
          error:
            'DeepSeek web login requires browser verification (Cloudflare). Sign in at chat.deepseek.com in a new tab and paste your session token/cookie, or add DEEPSEEK_API_KEY in Settings > Secrets.',
        });
      }

      let parsedToken = '';
      try {
        const parsed = JSON.parse(loginRes.text) as {
          data?: { biz_data?: { user?: { token?: string } }; token?: string };
        };
        parsedToken = parsed.data?.biz_data?.user?.token || parsed.data?.token || '';
      } catch {
        // ignore JSON parse issues
      }

      if (loginRes.status >= 400 || (!parsedToken && jar.size === 0)) {
        return res.status(401).json({
          error: 'Could not authenticate with DeepSeek using those credentials.',
        });
      }

      const token = crypto.randomBytes(32).toString('hex');
      deepseekSessions.set(token, {
        token,
        email,
        userToken: parsedToken || undefined,
        cookies: jar,
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res.json({
        sessionToken: token,
        email,
        mode: 'ACCOUNT',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/deepseek-auth/logout', (req, res) => {
    const header = req.headers['x-deepseek-session'] as string | undefined;
    if (header) {
      const clean = header.replace(/^Bearer\s+/i, '').trim();
      deepseekSessions.delete(clean);
    }
    res.json({ ok: true });
  });

  // Site Authentication: Subscribe Email (Beehiiv auto-subscribe + auto_login_enabled)
  app.post('/api/site-auth/subscribe', async (req, res) => {
    try {
      const body = (req.body || {}) as { siteUrl?: string; email?: string };
      const email = (body.email || '').trim();
      const rawSiteUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();

      if (!email || !email.includes('@') || !email.includes('.')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const validatedSite = await validateExternalUrl(rawSiteUrl);
      const subscribePageUrl = `${validatedSite.origin}/subscribe`;
      const transientJar = new Map<string, string>();

      let subscribePage = await safeFetchText(subscribePageUrl, {
        transientJar,
        allowRedirectErrors: true,
      });

      let $ = cheerio.load(subscribePage.text);
      let form = $('form[action*="/create"], form[action*="subscribe"]').first();

      if (subscribePage.status >= 400 || form.length === 0) {
        const fallbackPage = await safeFetchText(validatedSite.toString(), {
          transientJar,
          allowRedirectErrors: true,
        });
        if (fallbackPage.status < 400) {
          subscribePage = fallbackPage;
          $ = cheerio.load(fallbackPage.text);
          form = $('form[action*="/create"], form[action*="subscribe"], form').first();
        }
      }

      const actionAttr = form.attr('action') || '/create';
      const actionUrl = new URL(actionAttr, subscribePage.finalUrl || subscribePageUrl).toString();
      await validateExternalUrl(actionUrl);

      const formParams = new URLSearchParams();
      form.find('input[name]').each((_, el) => {
        const name = $(el).attr('name');
        if (!name) return;
        const type = ($(el).attr('type') || 'text').toLowerCase();
        if (type === 'email' || name.toLowerCase().includes('email')) {
          formParams.set(name, email);
        } else {
          formParams.set(name, $(el).attr('value') || '');
        }
      });

      if (!formParams.has('email')) {
        formParams.set('email', email);
      }
      if (!formParams.has('auto_login_enabled') && actionUrl.includes('/create')) {
        formParams.set('auto_login_enabled', 'true');
      }

      const submitRes = await safeFetchText(actionUrl, {
        method: 'POST',
        body: formParams.toString(),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: validatedSite.origin,
          Referer: subscribePage.finalUrl || subscribePageUrl,
        },
        transientJar,
        allowRedirectErrors: true,
      });

      const hasTurnstileChallenge =
        submitRes.status === 403 ||
        submitRes.text.includes('cf-turnstile') ||
        submitRes.text.includes('Just a moment');

      if (hasTurnstileChallenge) {
        return res.json({
          ok: false,
          subscribed: false,
          loggedIn: false,
          requiresBrowserVerification: true,
          subscribePageUrl,
          message:
            'This site requires quick browser verification to subscribe. Open the subscribe page in a new tab, enter your email once, and then connect your session if needed.',
        });
      }

      if (submitRes.status >= 400) {
        return res.status(400).json({
          error: `Could not complete subscription (status ${submitRes.status}). Try subscribing directly on the site page.`,
          subscribePageUrl,
        });
      }

      // Check whether Beehiiv auto_login_enabled issued subscriber cookies
      const hasSessionCookie = Array.from(transientJar.keys()).some((k) =>
        /session|auth|sub|token|beehiiv/i.test(k)
      ) || transientJar.size > 0;

      if (hasSessionCookie) {
        const token = crypto.randomBytes(32).toString('hex');
        const baseHost = normalizeBaseHost(validatedSite.hostname);
        siteSessions.set(token, {
          token,
          baseHost,
          email,
          cookies: transientJar,
          expiresAt: Date.now() + SESSION_TTL_MS,
        });

        return res.json({
          ok: true,
          subscribed: true,
          loggedIn: true,
          sessionToken: token,
          connectedHost: baseHost,
          email,
          subscribePageUrl,
          message: `Subscribed ${email} for daily news and connected your auto-login session.`,
        });
      }

      return res.json({
        ok: true,
        subscribed: true,
        loggedIn: false,
        subscribePageUrl,
        message: `Subscribed ${email} for daily incoming news! Public archive posts are ready to scan; if subscriber-only posts appear, verify via Magic Link in your inbox.`,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Site Authentication: Request Email Magic Link
  app.post('/api/site-auth/request-link', async (req, res) => {
    try {
      const body = (req.body || {}) as { siteUrl?: string; email?: string };
      const email = (body.email || '').trim();
      const rawSiteUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }

      const validatedSite = await validateExternalUrl(rawSiteUrl);
      const loginUrl = `${validatedSite.origin}/login`;
      const transientJar = new Map<string, string>();

      const loginPage = await safeFetchText(loginUrl, {
        transientJar,
        allowRedirectErrors: true,
      });

      const $ = cheerio.load(loginPage.text);
      const form = $('form[action*="sso_redirect"], form[action*="login"], form[action*="auth"], form').first();
      const actionAttr = form.attr('action') || '/authenticate/sso_redirect';
      const actionUrl = new URL(actionAttr, loginPage.finalUrl).toString();
      await validateExternalUrl(actionUrl);

      const formParams = new URLSearchParams();
      form.find('input[name]').each((_, el) => {
        const name = $(el).attr('name');
        if (!name) return;
        const type = ($(el).attr('type') || 'text').toLowerCase();
        if (type === 'email' || name.toLowerCase().includes('email')) {
          formParams.set(name, email);
        } else {
          formParams.set(name, $(el).attr('value') || '');
        }
      });

      if (!formParams.has('login_email') && !formParams.has('email')) {
        formParams.set('login_email', email);
      }
      if (!formParams.has('request_magic_link')) {
        formParams.set('request_magic_link', 'true');
      }

      const submitRes = await safeFetchText(actionUrl, {
        method: 'POST',
        body: formParams.toString(),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: validatedSite.origin,
          Referer: loginUrl,
        },
        transientJar,
        allowRedirectErrors: true,
      });

      const hasTurnstileChallenge =
        submitRes.status === 403 ||
        submitRes.text.includes('cf-turnstile') ||
        submitRes.text.includes('Just a moment');

      res.json({
        ok: true,
        loginPageUrl: loginUrl,
        emailSentAttempted: !hasTurnstileChallenge && submitRes.status < 400,
        requiresBrowserVerification: hasTurnstileChallenge,
        message: hasTurnstileChallenge
          ? 'This site uses bot protection on automated login requests. Open the site login page in a new tab, sign in with your email, then paste your magic link or session cookie below.'
          : `Login link requested for ${email}. Check your inbox and paste the login link below to connect your session.`,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/site-auth/verify-link', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        siteUrl?: string;
        email?: string;
        magicLinkUrl?: string;
      };
      const rawMagicLink = (body.magicLinkUrl || '').trim();
      const rawSiteUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();
      const email = (body.email || 'Subscriber').trim();

      if (!rawMagicLink) {
        return res.status(400).json({ error: 'Please paste the magic login link from your email.' });
      }

      const validatedSite = await validateExternalUrl(rawSiteUrl);
      const validatedMagicLink = await validateExternalUrl(rawMagicLink);

      const cookieJar = new Map<string, string>();
      const verifyRes = await safeFetchText(validatedMagicLink.toString(), {
        transientJar: cookieJar,
        allowRedirectErrors: true,
      });

      if (cookieJar.size === 0) {
        return res.status(401).json({
          error:
            'No session cookie was issued from that link. The link may have expired or require opening in your browser first.',
        });
      }

      const token = crypto.randomBytes(32).toString('hex');
      const baseHost = normalizeBaseHost(validatedSite.hostname);
      siteSessions.set(token, {
        token,
        baseHost,
        email,
        cookies: cookieJar,
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res.json({
        sessionToken: token,
        connectedHost: baseHost,
        email,
        finalStatus: verifyRes.status,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/site-auth/login-password', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        siteUrl?: string;
        loginUrl?: string;
        email?: string;
        password?: string;
      };
      const email = (body.email || '').trim();
      const password = body.password || '';
      const rawSiteUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();

      if (!email || !password) {
        return res.status(400).json({ error: 'Both email and password are required.' });
      }

      const validatedSite = await validateExternalUrl(rawSiteUrl);
      const targetLoginUrl = body.loginUrl?.trim()
        ? (await validateExternalUrl(body.loginUrl.trim())).toString()
        : `${validatedSite.origin}/login`;

      const cookieJar = new Map<string, string>();
      const loginPage = await safeFetchText(targetLoginUrl, {
        transientJar: cookieJar,
        allowRedirectErrors: true,
      });

      const $ = cheerio.load(loginPage.text);
      const form = $('form').filter((_, el) => $(el).find('input[type="password"]').length > 0).first();
      const fallbackForm = form.length ? form : $('form').first();
      const actionAttr = fallbackForm.attr('action') || targetLoginUrl;
      const actionUrl = new URL(actionAttr, loginPage.finalUrl).toString();
      await validateExternalUrl(actionUrl);

      const params = new URLSearchParams();
      fallbackForm.find('input[name]').each((_, el) => {
        const name = $(el).attr('name');
        if (!name) return;
        const type = ($(el).attr('type') || 'text').toLowerCase();
        if (type === 'password' || name.toLowerCase().includes('password')) {
          params.set(name, password);
        } else if (type === 'email' || name.toLowerCase().includes('email') || name.toLowerCase().includes('user')) {
          params.set(name, email);
        } else {
          params.set(name, $(el).attr('value') || '');
        }
      });

      if (!Array.from(params.keys()).some((k) => k.toLowerCase().includes('email') || k.toLowerCase().includes('user'))) {
        params.set('email', email);
      }
      if (!Array.from(params.keys()).some((k) => k.toLowerCase().includes('password'))) {
        params.set('password', password);
      }

      const submitRes = await safeFetchText(actionUrl, {
        method: 'POST',
        body: params.toString(),
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Origin: new URL(targetLoginUrl).origin,
          Referer: targetLoginUrl,
        },
        transientJar: cookieJar,
        allowRedirectErrors: true,
      });

      if (submitRes.status >= 400 || cookieJar.size === 0) {
        return res.status(401).json({
          error:
            'Login did not return an authenticated session. Check your credentials or use Magic Link / Session Cookie if the site uses passwordless login.',
        });
      }

      const token = crypto.randomBytes(32).toString('hex');
      const baseHost = normalizeBaseHost(validatedSite.hostname);
      siteSessions.set(token, {
        token,
        baseHost,
        email,
        cookies: cookieJar,
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res.json({
        sessionToken: token,
        connectedHost: baseHost,
        email,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/site-auth/set-cookie', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        siteUrl?: string;
        email?: string;
        cookieHeader?: string;
      };
      const rawSiteUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();
      const rawCookie = (body.cookieHeader || '').trim();
      const email = (body.email || 'Subscriber Session').trim();

      if (!rawCookie) {
        return res.status(400).json({ error: 'Please paste a valid Cookie header string.' });
      }

      const validatedSite = await validateExternalUrl(rawSiteUrl);
      const jar = parseRawCookieString(rawCookie);
      if (jar.size === 0) {
        return res.status(400).json({ error: 'No valid name=value cookies were found in that input.' });
      }

      const token = crypto.randomBytes(32).toString('hex');
      const baseHost = normalizeBaseHost(validatedSite.hostname);
      siteSessions.set(token, {
        token,
        baseHost,
        email,
        cookies: jar,
        expiresAt: Date.now() + SESSION_TTL_MS,
      });

      res.json({
        sessionToken: token,
        connectedHost: baseHost,
        email,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/site-auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      siteSessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.post('/api/feed', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        siteUrl?: string;
        sourcePreset?: 'SL_TRADING' | 'TRADING_ECONOMICS_CRYPTO' | 'COMBINED' | 'CUSTOM';
        cryptoOnly?: boolean;
        page?: number;
        forceRefresh?: boolean;
      };
      const preset = body.sourcePreset || 'CUSTOM';
      const targetUrl = (body.siteUrl || DEFAULT_SITE_URL).trim();
      const page = Math.max(1, Math.min(20, Number(body.page) || 1));
      const forceRefresh = Boolean(body.forceRefresh);
      const session = getSessionFromAuthHeader(req.headers.authorization);
      const dsSession = getDeepSeekSession(req.headers['x-deepseek-session'] as string | undefined);
      const hasDeepSeek = Boolean(getDeepSeekEnvKey() || dsSession);

      let scrapedPosts: RawScrapedPost[] = [];
      let siteTitle = '';
      let finalSiteUrl = targetUrl;
      let hasMore = false;
      let cryptoFiltered = Boolean(body.cryptoOnly);

      if (preset === 'COMBINED') {
        const [slRes, teRes] = await Promise.all([
          scrapeTargetSite(DEFAULT_SITE_URL, page, session),
          page === 1
            ? scrapeTradingEconomicsCrypto(session)
            : Promise.resolve({ siteUrl: TRADING_ECONOMICS_NEWS_URL, siteTitle: '', hasMore: false, posts: [] }),
        ]);
        scrapedPosts = [...slRes.posts, ...teRes.posts];
        siteTitle = 'SL Trading Academy + TradingEconomics Crypto';
        finalSiteUrl = DEFAULT_SITE_URL;
        hasMore = slRes.hasMore;
        cryptoFiltered = true;
      } else if (preset === 'TRADING_ECONOMICS_CRYPTO' || targetUrl.toLowerCase().includes('tradingeconomics.com')) {
        const teRes = await scrapeTradingEconomicsCrypto(session);
        scrapedPosts = teRes.posts;
        siteTitle = teRes.siteTitle;
        finalSiteUrl = teRes.siteUrl;
        hasMore = false;
        cryptoFiltered = true;
      } else {
        const scraped = await scrapeTargetSite(targetUrl, page, session);
        scrapedPosts = scraped.posts;
        siteTitle = scraped.siteTitle;
        finalSiteUrl = scraped.siteUrl;
        hasMore = scraped.hasMore;
      }

      if (scrapedPosts.length === 0) {
        return res.status(404).json({
          error: 'No analyzable articles or news items were found on that page. Try another source or URL.',
        });
      }

      const now = Date.now();
      const cachedResults = new Map<string, AnalyzedArticle>();
      const toAnalyze: RawScrapedPost[] = [];

      for (const post of scrapedPosts) {
        const key = getCacheKey(post.url, session, hasDeepSeek);
        const cached = articleCache.get(key);
        if (!forceRefresh && cached && cached.expiresAt > now) {
          cachedResults.set(post.url, cached.article);
        } else {
          toAnalyze.push(post);
        }
      }

      const freshlyAnalyzed: AnalyzedArticle[] = [];
      for (let i = 0; i < toAnalyze.length; i += 6) {
        const batch = toAnalyze.slice(i, i + 6);
        const batchResults = await analyzeBatchDualEngine(batch, cryptoFiltered && preset !== 'COMBINED', dsSession);
        for (const analyzed of batchResults) {
          articleCache.set(getCacheKey(analyzed.url, session, hasDeepSeek), {
            article: analyzed,
            expiresAt: Date.now() + ARTICLE_CACHE_TTL_MS,
          });
          freshlyAnalyzed.push(analyzed);
        }
      }

      const freshByUrl = new Map(freshlyAnalyzed.map((a) => [a.url, a]));
      const orderedArticles = scrapedPosts
        .map((post, idx) => {
          const item = freshByUrl.get(post.url) || cachedResults.get(post.url);
          if (!item) return null;
          return { ...item, id: `${item.url}::${page}::${idx}` };
        })
        .filter((item): item is AnalyzedArticle => item !== null);

      const payload: SiteFeedResponse = {
        siteUrl: finalSiteUrl,
        siteTitle,
        page,
        hasMore,
        cryptoFiltered,
        fetchedAt: new Date().toISOString(),
        articles: orderedArticles,
        cachedCount: cachedResults.size,
        freshlyAnalyzedCount: freshlyAnalyzed.length,
        aiStatus: getAiStatus(dsSession),
      };

      res.json(payload);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/analyze-custom', async (req, res) => {
    try {
      const body = (req.body || {}) as { url?: string; text?: string };
      const rawUrl = (body.url || '').trim();
      const rawText = (body.text || '').trim();
      const session = getSessionFromAuthHeader(req.headers.authorization);
      const dsSession = getDeepSeekSession(req.headers['x-deepseek-session'] as string | undefined);

      if (!rawUrl && !rawText) {
        return res.status(400).json({ error: 'Provide either a news URL or news text to analyze.' });
      }

      let postToAnalyze: RawScrapedPost;
      if (rawUrl) {
        const validated = await validateExternalUrl(rawUrl);
        const fetched = await scrapeBeehiivPost(validated.toString(), validated.hostname, validated.hostname, session);
        if (!fetched || !fetched.bodyText) {
          return res.status(422).json({ error: 'Could not extract readable article content from that URL.' });
        }
        postToAnalyze = fetched;
      } else {
        postToAnalyze = {
          url: 'custom://snippet',
          sourceName: 'Custom Snippet',
          title: rawText.slice(0, 90) + (rawText.length > 90 ? '...' : ''),
          publishedAt: new Date().toISOString(),
          thumbnailUrl: null,
          excerpt: rawText.slice(0, 260),
          bodyText: rawText.slice(0, 6500),
        };
      }

      const [analyzed] = await analyzeBatchDualEngine([postToAnalyze], false, dsSession);
      const result: CustomAnalysisResponse = {
        title: analyzed.title,
        sourceUrl: rawUrl ? analyzed.url : null,
        sentiment: analyzed.sentiment,
        confidence: analyzed.confidence,
        impact: analyzed.impact,
        assets: analyzed.assets,
        headlineEn: analyzed.headlineEn,
        summarySi: analyzed.summarySi,
        summaryEn: analyzed.summaryEn,
        bullishFactors: analyzed.bullishFactors,
        bearishFactors: analyzed.bearishFactors,
        keyMetrics: analyzed.keyMetrics,
        modelVerdicts: analyzed.modelVerdicts,
        consensusStatus: analyzed.consensusStatus,
        analyzedAt: analyzed.analyzedAt,
      };
      res.json(result);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const safeCode = result.code
          .replace('transport.connect(createHMRHandler(handleMessage));', '/* HMR WebSocket disabled */')
          .replace('ws.send(JSON.stringify(data));', 'ws?.send(JSON.stringify(data));');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(safeCode);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
