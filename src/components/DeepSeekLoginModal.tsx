import { Check, CheckCircle2, Copy, Cpu, ExternalLink, Loader2, LogOut, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export interface DeepSeekSessionInfo {
  token: string;
  email: string;
}

interface DeepSeekLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  envConfigured: boolean;
  session: DeepSeekSessionInfo | null;
  onConnected: (session: DeepSeekSessionInfo) => void;
  onDisconnected: () => void;
}

const CONSOLE_HELPER_SNIPPET =
  "copy(JSON.parse(localStorage.getItem('userToken')||'{}').value || localStorage.getItem('userToken') || '')";

export function DeepSeekLoginModal({
  isOpen,
  onClose,
  envConfigured,
  session,
  onConnected,
  onDisconnected,
}: DeepSeekLoginModalProps) {
  const [mode, setMode] = useState<'GOOGLE_SESSION' | 'ACCOUNT'>('GOOGLE_SESSION');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [userToken, setUserToken] = useState('');
  const [cookieHeader, setCookieHeader] = useState('');
  const [copiedHelper, setCopiedHelper] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopyHelper = async () => {
    try {
      await navigator.clipboard.writeText(CONSOLE_HELPER_SNIPPET);
      setCopiedHelper(true);
      window.setTimeout(() => setCopiedHelper(false), 2000);
    } catch {
      // Fallback: ignore if clipboard permission blocked
    }
  };

  const handleSessionConnect = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/deepseek-auth/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim() || 'DeepSeek Google Account',
          userToken: userToken.trim(),
          cookieHeader: cookieHeader.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save DeepSeek session.');
      }
      setUserToken('');
      setCookieHeader('');
      onConnected({ token: data.sessionToken, email: data.email });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect DeepSeek session.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAccountLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/deepseek-auth/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.requiresBrowserLogin) {
          setMode('GOOGLE_SESSION');
        }
        throw new Error(data.error || 'Could not sign in to DeepSeek.');
      }
      setPassword('');
      onConnected({ token: data.sessionToken, email: data.email });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'DeepSeek sign-in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!session) return;
    setIsLoading(true);
    try {
      await fetch('/api/deepseek-auth/logout', {
        method: 'POST',
        headers: { 'X-DeepSeek-Session': `Bearer ${session.token}` },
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
      aria-labelledby="deepseek-login-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#0C1528]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-slate-700 dark:text-indigo-400" aria-hidden="true" />
            <h2 id="deepseek-login-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              DeepSeek Dual-AI Consensus
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close DeepSeek dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          {envConfigured && (
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                DeepSeek API is active via your server environment (<code className="font-mono">DEEPSEEK_API_KEY</code>). Every article is automatically cross-checked by both Gemini and DeepSeek.
              </span>
            </div>
          )}

          {session && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-800/70 dark:bg-emerald-950/35">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    DeepSeek connected ({session.email})
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400">
                    Dual-AI consensus active for incoming &amp; archive news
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
            Combine DeepSeek with Gemini for higher-accuracy Bullish/Bearish consensus. Sign in with Google on{' '}
            <a
              href="https://chat.deepseek.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-slate-800 underline dark:text-sky-400"
            >
              chat.deepseek.com
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            {' '}and connect your session token, or configure <code className="font-mono text-slate-800 dark:text-slate-200">DEEPSEEK_API_KEY</code> in Settings &gt; Secrets.
          </p>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 w-fit dark:border-slate-700 dark:bg-[#081021]">
            <button
              type="button"
              onClick={() => {
                setMode('GOOGLE_SESSION');
                setError(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'GOOGLE_SESSION'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Google Login Session
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('ACCOUNT');
                setError(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === 'ACCOUNT'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Email &amp; Password
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}

          {mode === 'GOOGLE_SESSION' ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 dark:border-slate-700 dark:bg-[#081021]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Step 1: Sign in with Google on DeepSeek
                  </span>
                  <a
                    href="https://chat.deepseek.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap"
                  >
                    <span>Open chat.deepseek.com</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                  <span className="text-xs text-slate-600 dark:text-slate-400">
                    Step 2: In that tab press <code className="font-mono text-slate-800 dark:text-slate-200">F12</code> → Console, run this helper, and paste below:
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyHelper}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                  >
                    {copiedHelper ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy Helper</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <form onSubmit={handleSessionConnect} className="space-y-3">
                <div>
                  <label htmlFor="ds-session-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Google / DeepSeek Email Label (Optional)
                  </label>
                  <input
                    id="ds-session-email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your-google-email@gmail.com"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                  />
                </div>
                <div>
                  <label htmlFor="ds-user-token" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    DeepSeek Session Token (<code className="font-mono">userToken</code>)
                  </label>
                  <input
                    id="ds-user-token"
                    type="password"
                    value={userToken}
                    onChange={(e) => setUserToken(e.target.value)}
                    placeholder="Paste token copied from chat.deepseek.com"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                  />
                </div>
                <div>
                  <label htmlFor="ds-cookie" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Session Cookie Header (Optional)
                  </label>
                  <textarea
                    id="ds-cookie"
                    rows={2}
                    value={cookieHeader}
                    onChange={(e) => setCookieHeader(e.target.value)}
                    placeholder="ds_session=...; cf_clearance=..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading || (!userToken.trim() && !cookieHeader.trim())}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                  >
                    {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    <span>Connect DeepSeek Session</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <form onSubmit={handleAccountLogin} className="space-y-3">
              <div>
                <label htmlFor="ds-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  DeepSeek Email
                </label>
                <input
                  id="ds-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div>
                <label htmlFor="ds-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <input
                  id="ds-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your DeepSeek password"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081021] dark:text-slate-100 dark:focus:border-sky-400"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>Sign In to DeepSeek</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
