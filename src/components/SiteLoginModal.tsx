import { CheckCircle2, ExternalLink, KeyRound, Loader2, LogOut, Mail, Sparkles, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export interface SiteSessionInfo {
  token: string;
  email: string;
  connectedHost: string;
}

interface SiteLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteUrl: string;
  session: SiteSessionInfo | null;
  onConnected: (session: SiteSessionInfo) => void;
  onDisconnected: () => void;
}

type AuthTab = 'SUBSCRIBE' | 'MAGIC_LINK' | 'PASSWORD' | 'COOKIE';

function getSafeSiteOrigin(siteUrl: string): string {
  try {
    const u = new URL(siteUrl);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return u.origin;
    }
  } catch {
    // ignore invalid URL
  }
  return 'https://www.sltradingacademy.com';
}

export function SiteLoginModal({
  isOpen,
  onClose,
  siteUrl,
  session,
  onConnected,
  onDisconnected,
}: SiteLoginModalProps) {
  const [activeTab, setActiveTab] = useState<AuthTab>('SUBSCRIBE');
  const [email, setEmail] = useState('');
  const [magicLinkUrl, setMagicLinkUrl] = useState('');
  const [password, setPassword] = useState('');
  const [loginUrl, setLoginUrl] = useState('');
  const [cookieHeader, setCookieHeader] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<'info' | 'success'>('info');
  const [subscribeFallbackUrl, setSubscribeFallbackUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const siteOrigin = getSafeSiteOrigin(siteUrl);
  const defaultSubscribePageUrl = `${siteOrigin}/subscribe`;
  const defaultLoginPageUrl = `${siteOrigin}/login`;

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setStatusMessage(null);
    setSubscribeFallbackUrl(null);

    try {
      const res = await fetch('/api/site-auth/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl, email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.subscribePageUrl) {
          setSubscribeFallbackUrl(data.subscribePageUrl);
        }
        throw new Error(data.error || 'Could not complete email subscription.');
      }

      if (data.loggedIn && data.sessionToken) {
        onConnected({
          token: data.sessionToken,
          email: data.email || email.trim(),
          connectedHost: data.connectedHost,
        });
        setStatusKind('success');
        setStatusMessage(data.message || 'Subscribed & auto-login session connected.');
        return;
      }

      if (data.requiresBrowserVerification) {
        setSubscribeFallbackUrl(data.subscribePageUrl || defaultSubscribePageUrl);
        setStatusKind('info');
        setStatusMessage(data.message);
        return;
      }

      setStatusKind(data.subscribed ? 'success' : 'info');
      setStatusMessage(data.message || 'Subscribed to daily incoming news.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Subscription failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestMagicLink = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/site-auth/request-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl, email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not initiate email login.');
      }
      setStatusKind('info');
      setStatusMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send login request.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyMagicLink = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/site-auth/verify-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteUrl,
          email: email.trim() || 'Subscriber',
          magicLinkUrl: magicLinkUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to verify login link.');
      }
      onConnected({
        token: data.sessionToken,
        email: data.email,
        connectedHost: data.connectedHost,
      });
      setMagicLinkUrl('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/site-auth/login-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteUrl,
          loginUrl: loginUrl.trim() || undefined,
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Email/password sign-in failed.');
      }
      setPassword('');
      onConnected({
        token: data.sessionToken,
        email: data.email,
        connectedHost: data.connectedHost,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetCookie = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/site-auth/set-cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteUrl,
          email: email.trim() || 'Subscriber Session',
          cookieHeader: cookieHeader.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save session cookie.');
      }
      setCookieHeader('');
      onConnected({
        token: data.sessionToken,
        email: data.email,
        connectedHost: data.connectedHost,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to store session.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!session) return;
    setIsLoading(true);
    try {
      await fetch('/api/site-auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      });
    } finally {
      setIsLoading(false);
      onDisconnected();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-login-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-700 dark:text-sky-400" aria-hidden="true" />
            <h2 id="site-login-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              Subscribe &amp; Email Login
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscribe and login modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {session && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-800/70 dark:bg-emerald-950/35">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    Connected as {session.email}
                  </div>
                  <div className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                    Active session for {session.connectedHost}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDisconnect}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Disconnect</span>
              </button>
            </div>
          )}

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Subscribe your email to receive daily incoming news and enable auto-login for{' '}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {siteOrigin.replace(/^https?:\/\//, '')}
            </span>
            , or verify an existing subscriber session. Cookies stay in server memory only.
          </p>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 w-fit dark:border-slate-700 dark:bg-[#081021]">
            {(['SUBSCRIBE', 'MAGIC_LINK', 'PASSWORD', 'COOKIE'] as AuthTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setError(null);
                  setStatusMessage(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab === 'SUBSCRIBE'
                  ? 'Subscribe Email'
                  : tab === 'MAGIC_LINK'
                    ? 'Magic Link'
                    : tab === 'PASSWORD'
                      ? 'Password'
                      : 'Cookie'}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}

          {statusMessage && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                statusKind === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-[#081021] dark:text-slate-300'
              }`}
            >
              <p>{statusMessage}</p>
              {subscribeFallbackUrl && (
                <a
                  href={subscribeFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 font-semibold text-slate-900 underline dark:text-sky-300"
                >
                  <span>Open Subscribe Page</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {activeTab === 'SUBSCRIBE' && (
            <form onSubmit={handleSubscribe} className="space-y-3">
              <div>
                <label htmlFor="site-subscribe-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address (Daily News Subscription + Auto-Login)
                </label>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="site-subscribe-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your-email@example.com"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Subscribe &amp; Connect</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>Prefer to subscribe directly on the site?</span>
                <a
                  href={defaultSubscribePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 hover:underline dark:text-sky-400 dark:hover:text-sky-300"
                >
                  <span>Open Subscribe Page</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </form>
          )}

          {activeTab === 'MAGIC_LINK' && (
            <div className="space-y-4">
              <form onSubmit={handleRequestMagicLink} className="space-y-2.5">
                <label htmlFor="site-login-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  1. Request Email Login Link
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="site-login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your-email@example.com"
                      className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Send Login Link</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>If the site asks for browser verification:</span>
                  <a
                    href={defaultLoginPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 hover:underline dark:text-sky-400 dark:hover:text-sky-300"
                  >
                    <span>Open Site Login Page</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </form>

              <form onSubmit={handleVerifyMagicLink} className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                <label htmlFor="site-magic-link" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  2. Paste Magic Link from Email Inbox
                </label>
                <input
                  id="site-magic-link"
                  type="url"
                  required
                  value={magicLinkUrl}
                  onChange={(e) => setMagicLinkUrl(e.target.value)}
                  placeholder="https://www.sltradingacademy.com/authenticate?token=..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Verify &amp; Connect</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'PASSWORD' && (
            <form onSubmit={handlePasswordLogin} className="space-y-3">
              <div>
                <label htmlFor="pw-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address
                </label>
                <input
                  id="pw-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="pw-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  id="pw-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your site password"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="pw-login-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Login Page URL (Optional)
                </label>
                <input
                  id="pw-login-url"
                  type="url"
                  value={loginUrl}
                  onChange={(e) => setLoginUrl(e.target.value)}
                  placeholder={defaultLoginPageUrl}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Sign In to Site</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === 'COOKIE' && (
            <form onSubmit={handleSetCookie} className="space-y-3">
              <div>
                <label htmlFor="cookie-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Account Label / Email (Optional)
                </label>
                <input
                  id="cookie-email"
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="cookie-header" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Authenticated Cookie String
                </label>
                <textarea
                  id="cookie-header"
                  rows={3}
                  required
                  value={cookieHeader}
                  onChange={(e) => setCookieHeader(e.target.value)}
                  placeholder="session_token=...; _beehiiv_session=..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Connect Session</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
