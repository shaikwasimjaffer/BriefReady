import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, LogIn, Shield, Sparkles, UserPlus, X } from 'lucide-react';

export default function AuthModal({
  open,
  onClose,
  demoConfig,
  onLogin,
  onRegister,
  onDemoLogin,
  initialMode = 'login',
  contextMessage = '',
}) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setBusy(true);
    try {
      await onDemoLogin();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not start Judge Demo session.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#202939]/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F0FF] text-[#4F4EC0]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-base font-semibold text-[#202939]">
                {mode === 'register' ? 'Create BriefReady Account' : 'Sign In to BriefReady'}
              </h2>
              <p className="text-xs text-[#596579]">
                Cookie session auth for persistent projects, reviews, and exports
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-[#596579] transition hover:bg-[#F7F8FC] hover:text-[#202939]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {contextMessage && (
            <div className="rounded-lg border border-[#7776D8]/30 bg-[#F0F0FF]/70 px-3 py-2 text-xs text-[#202939]">
              {contextMessage}
            </div>
          )}

          {demoConfig?.enabled && (
            <div className="rounded-xl border border-[#7776D8]/40 bg-[#F5F6FF] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#4F4EC0]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Judge Demo Sandbox
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                    Explore multi-project versioning, client reviews, and document exports with one click.
                  </p>
                </div>
              </div>
              {demoConfig.email && (
                <div className="mt-2.5 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-2 text-[11px] text-[#475467]">
                  <div>
                    <span className="font-semibold text-[#202939]">Demo Email:</span>{' '}
                    <code className="font-mono text-[#4F4EC0]">{demoConfig.email}</code>
                  </div>
                  {demoConfig.password && (
                    <div className="mt-0.5">
                      <span className="font-semibold text-[#202939]">Demo Password:</span>{' '}
                      <code className="font-mono text-[#4F4EC0]">{demoConfig.password}</code>
                    </div>
                  )}
                </div>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDemo}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#5B5AC7] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4F4EC0] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Try Judge Demo
                </button>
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
                    className="rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-medium text-[#202939] transition hover:bg-[#F7F8FC] disabled:opacity-60"
                  >
                    Fill Credentials
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex rounded-lg border border-[#E5E7EB] bg-[#F7F8FC] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-md py-1.5 transition ${
                mode === 'login' ? 'bg-white text-[#202939] shadow-2xs' : 'text-[#596579] hover:text-[#202939]'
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
                mode === 'register' ? 'bg-white text-[#202939] shadow-2xs' : 'text-[#596579] hover:text-[#202939]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#202939]">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Developer"
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#202939] outline-none focus:border-[#5B5AC7] focus:ring-2 focus:ring-[#7776D8]/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#202939]">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#202939] outline-none focus:border-[#5B5AC7] focus:ring-2 focus:ring-[#7776D8]/20"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#202939]">
                Password {mode === 'register' && <span className="text-[#596579]">(min 8 chars)</span>}
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm text-[#202939] outline-none focus:border-[#5B5AC7] focus:ring-2 focus:ring-[#7776D8]/20"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#202939] bg-[#202939] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#111827] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'register' ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              {mode === 'register' ? 'Create Account & Continue' : 'Sign In'}
            </button>
          </form>

          <p className="flex items-center gap-1.5 text-[11px] text-[#596579]">
            <Shield className="h-3.5 w-3.5 shrink-0 text-[#4F4EC0]" aria-hidden="true" />
            Protected by HttpOnly session cookies and CSRF tokens (in-memory server sessions).
          </p>
        </div>
      </div>
    </div>
  );
}
