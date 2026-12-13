import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, LogIn, Sparkles, UserPlus, X } from 'lucide-react';
import { copyTextToClipboard } from '../utils/clipboard';

export default function AuthModal({
  open,
  onClose,
  demoConfig,
  onLogin,
  onRegister,
  initialMode = 'login',
  contextMessage = '',
  showDemoCredentials = false,
}) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copiedField, setCopiedField] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, busy, onClose]);

  if (!open) {
    return null;
  }

  const handleCopyCred = async (field, val) => {
    const ok = await copyTextToClipboard(val);
    if (ok) {
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? '' : prev)), 1800);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'register' && (!name.trim() || password.length < 8)) {
      setError('Provide your name and a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') {
        await onRegister({ name: name.trim(), email: email.trim(), password });
      } else {
        await onLogin({ email: email.trim(), password });
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Sign in failed. Check your credentials and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E8E8E6] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E8E8E6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F4F2] text-[#111111]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-[#111111]">
                {mode === 'register' ? 'Create Account' : showDemoCredentials ? 'Judge Demo access' : 'Sign In'}
              </h2>
              <p className="text-xs text-[#666666]">
                {showDemoCredentials && mode === 'login'
                  ? 'Use the judge credentials below, then sign in when you’re ready.'
                  : 'Save projects, create client review links, and export briefs'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-[#666666] transition hover:bg-[#FAFAFA] hover:text-[#111111]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {contextMessage && (
            <div className="rounded-lg border border-[#E8E8E6] bg-[#F4F4F2] px-3 py-2 text-xs text-[#111111]">
              {contextMessage}
            </div>
          )}

          {demoConfig?.enabled && (
            <div className="rounded-lg border border-[#D2D2CF] bg-[#FAFAFA] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Judge Demo account
                  </p>
                  <p className="mt-0.5 text-xs text-[#555555]">
                    Sample projects are ready in this restricted account. Signing in is a separate step.
                  </p>
                </div>
              </div>

              {(demoConfig.email || demoConfig.password) && (
                <details open={showDemoCredentials} className="mt-2.5 border-t border-[#E8E8E6] pt-2">
                  <summary className="cursor-pointer text-[11px] font-medium text-[#555555] hover:text-[#111111]">
                    View or copy demo credentials
                  </summary>
                  <div className="mt-2 space-y-2 rounded-lg border border-[#E8E8E6] bg-white p-3 text-xs">
                    {demoConfig.email && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-[#666666]">Email address</p>
                          <code className="break-all font-mono text-[#111111]">{demoConfig.email}</code>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyCred('email', demoConfig.email)}
                          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#E2E6E7] px-2.5 text-xs text-[#303438] hover:bg-[#F5F6F6]"
                        >
                          {copiedField === 'email' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedField === 'email' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                    {demoConfig.password && (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-[#666666]">Password</p>
                          <code className="break-all font-mono text-[#111111]">{demoConfig.password}</code>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyCred('password', demoConfig.password)}
                          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-[#E2E6E7] px-2.5 text-xs text-[#303438] hover:bg-[#F5F6F6]"
                        >
                          {copiedField === 'password' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedField === 'password' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                    {demoConfig.email && demoConfig.password && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setMode('login');
                          setEmail(demoConfig.email);
                          setPassword(demoConfig.password);
                          setError('');
                        }}
                        className="mt-1 min-h-10 w-full rounded-md border border-[#D2D2CF] bg-[#FAFAFA] px-3 text-xs font-medium text-[#111111] hover:bg-[#F4F4F2]"
                      >
                        Fill sign-in fields
                      </button>
                    )}
                  </div>
                </details>
              )}
            </div>
          )}

          <div className="flex rounded-lg border border-[#E8E8E6] bg-[#FAFAFA] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-md py-1.5 transition ${
                mode === 'login' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#666666] hover:text-[#111111]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-md py-1.5 transition ${
                mode === 'register' ? 'bg-white text-[#111111] shadow-2xs' : 'text-[#666666] hover:text-[#111111]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#111111]">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Developer"
                  className="mt-1 w-full rounded-lg border border-[#E8E8E6] px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/10"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#111111]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-[#E8E8E6] px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/10"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#111111]">
                Password {mode === 'register' && <span className="text-[#666666]">(min 8 chars)</span>}
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-[#E8E8E6] px-3 py-2 text-sm text-[#111111] outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/10"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-dashed border-[#666666] bg-[#FAFAFA] px-3 py-2 text-xs text-[#111111]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#111111] bg-white px-4 py-2 text-xs font-semibold text-[#111111] transition hover:bg-[#F4F4F2] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : mode === 'register' ? (
                <UserPlus className="h-3.5 w-3.5" />
              ) : (
                <LogIn className="h-3.5 w-3.5" />
              )}
              {mode === 'register' ? 'Create Account & Continue' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
