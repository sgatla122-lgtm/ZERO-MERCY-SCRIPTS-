import { Check, Copy, Eye, EyeOff, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { signInWithGooglePopup } from '../lib/firebaseAuth';
import { SCRIPT_CATEGORIES, type ScriptCategory, type UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  onClose: () => void;
  onSuccess: (token: string, user: UserProfile) => void;
}

export function AuthModal({ isOpen, initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [challengeA, setChallengeA] = useState(4);
  const [challengeB, setChallengeB] = useState(7);
  const [captchaInput, setCaptchaInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [createdSession, setCreatedSession] = useState<{ token: string; user: UserProfile } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const regenerateChallenge = () => {
    setChallengeA(Math.floor(Math.random() * 8) + 2);
    setChallengeB(Math.floor(Math.random() * 8) + 2);
    setCaptchaInput('');
  };

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
    setShowPassword(false);
    setCreatedSession(null);
    setCopiedId(false);
    if (isOpen) {
      regenerateChallenge();
    }
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      const { accessToken } = await signInWithGooglePopup();
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      });
      const data = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
      if (!res.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Could not verify Google account with the server.');
        return;
      }
      setCreatedSession({ token: data.token, user: data.user });
      onSuccess(data.token, data.user);
    } catch (err) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Google Sign-In popup was closed before completing.'
          : err instanceof Error && err.message.includes('popup-blocked')
          ? 'Popup was blocked by your browser. Please allow popups for Google Sign-In.'
          : err instanceof Error
          ? err.message
          : 'Unable to complete Google Sign-In.';
      setErrorMsg(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const parsedAnswer = Number(captchaInput.trim());
    if (!captchaInput.trim() || Number.isNaN(parsedAnswer)) {
      setErrorMsg('Complete the security verification challenge.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'signup'
          ? {
              username,
              email,
              password,
              expectedAnswer: challengeA + challengeB,
              userAnswer: parsedAnswer,
            }
          : {
              identifier,
              password,
              expectedAnswer: challengeA + challengeB,
              userAnswer: parsedAnswer,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { token?: string; user?: UserProfile; error?: string };
      if (!res.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Authentication failed.');
        regenerateChallenge();
        return;
      }
      setCreatedSession({ token: data.token, user: data.user });
      onSuccess(data.token, data.user);
    } catch {
      setErrorMsg('Network error communicating with authentication server.');
    } finally {
      setLoading(false);
    }
  };

  const copyMemberId = async () => {
    if (!createdSession?.user.id) return;
    try {
      await navigator.clipboard.writeText(createdSession.user.id);
    } catch {
      // clipboard fallback
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-[75] flex h-screen w-screen flex-col overflow-y-auto bg-[#06030D] text-purple-50"
    >
      {/* Ambient Royal Purple 3D Horizon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(147,51,234,0.36),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(192,132,252,0.18),transparent_50%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(168,85,247,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.2) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      {/* Full-Screen Top Bar */}
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-purple-500/25 bg-[#090414]/90 px-4 sm:px-8">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold tracking-widest text-purple-100 uppercase">
          <Sparkles className="h-4 w-4 text-fuchsia-400" />
          <span>ZERO MERCY · ACCOUNT PORTAL</span>
        </span>
        <button
          type="button"
          aria-label="Close auth dialog"
          onClick={onClose}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-purple-400/50 bg-[#160B2B] px-4 text-xs font-bold text-purple-100 hover:bg-purple-700 cursor-pointer"
        >
          <X className="h-4 w-4" />
          <span>Close</span>
        </button>
      </header>

      {/* Center Stage */}
      <div className="relative z-10 flex flex-1 items-center justify-center p-4 py-10">
        {createdSession ? (
          <div className="zm-3d-elevate w-full max-w-md rounded-3xl border border-fuchsia-400/45 bg-[#120A22] p-8 text-center shadow-[0_28px_80px_-20px_rgba(147,51,234,0.65)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-purple-600 shadow-lg">
              <Check className="h-7 w-7 text-white" />
            </span>
            <p className="mt-4 font-mono text-[11px] font-semibold tracking-[0.28em] text-fuchsia-300 uppercase">
              Verified Member Access
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Welcome, {createdSession.user.username}!
            </h2>
            <p className="mt-2 text-xs text-purple-200/80">
              Here is your unique personal ZERO MERCY Member ID:
            </p>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-purple-400/40 bg-[#080412] px-4 py-3">
              <span className="truncate font-mono text-sm font-bold text-fuchsia-200">
                {createdSession.user.id}
              </span>
              <button
                type="button"
                onClick={copyMemberId}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-purple-700 px-3 text-xs font-bold text-white hover:bg-purple-600 cursor-pointer"
              >
                {copiedId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId ? 'Copied!' : 'Copy ID'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="zm-bevel-btn mt-6 h-11 w-full rounded-xl bg-gradient-to-r from-purple-700 to-fuchsia-600 text-sm font-bold text-white cursor-pointer"
            >
              Enter ZERO MERCY Portal
            </button>
          </div>
        ) : (
          <div className="zm-3d-elevate w-full max-w-md rounded-3xl border border-purple-400/40 bg-[#120A22] p-6 shadow-[0_28px_80px_-20px_rgba(124,58,237,0.6)] sm:p-8">
            <div className="text-center">
              <p className="font-mono text-[11px] font-semibold tracking-[0.28em] text-purple-300 uppercase">
                Full-Screen Sign In
              </p>
              <h2
                id="auth-modal-title"
                className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl"
              >
                {mode === 'signup' ? 'Create Your Account' : 'Sign In to ZERO MERCY'}
              </h2>
            </div>

            {/* Continue with Google Button */}
            <button
              type="button"
              disabled={googleLoading}
              onClick={() => void handleGoogleSignIn()}
              className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-purple-300/40 bg-white px-4 text-sm font-bold text-zinc-900 shadow-md transition-all hover:bg-purple-50 disabled:opacity-60 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-purple-300/60 uppercase">
              <span className="h-px flex-1 bg-purple-500/25" />
              <span>or with account</span>
              <span className="h-px flex-1 bg-purple-500/25" />
            </div>

            <div className="flex gap-1 rounded-xl border border-purple-500/25 bg-[#080412] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-purple-300/75 hover:text-white'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                }}
                className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-purple-300/75 hover:text-white'
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'signup' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-purple-200">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="yakuza_member"
                      className="mt-1 h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-sm text-purple-50 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-purple-200">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="member@domain.com"
                      className="mt-1 h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-sm text-purple-50 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-purple-200">
                    Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="member@domain.com or username"
                    className="mt-1 h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] px-3 text-sm text-purple-50 focus:border-purple-400 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-purple-200">
                  Password (minimum 8 characters)
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full rounded-xl border border-purple-500/30 bg-[#080412] pr-11 pl-3 text-sm text-purple-50 focus:border-purple-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'View password'}
                    title={showPassword ? 'Hide password' : 'View password'}
                    className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-purple-300 transition-colors hover:bg-purple-900/50 hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Human Verification */}
              <div className="rounded-xl border border-purple-500/25 bg-[#080412] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-purple-200">
                    <ShieldCheck className="h-3.5 w-3.5 text-purple-300" />
                    Security Verification: {challengeA} + {challengeB} = ?
                  </span>
                  <input
                    type="number"
                    required
                    value={captchaInput}
                    onChange={(e) => setCaptchaInput(e.target.value)}
                    aria-label="CAPTCHA answer"
                    className="h-8 w-16 rounded-lg border border-purple-500/35 bg-[#120A22] px-2 text-center font-mono text-xs text-purple-50 focus:border-purple-400 focus:outline-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="zm-bevel-btn h-11 w-full rounded-xl bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600 text-xs font-bold tracking-wide text-white shadow-[0_8px_24px_-8px_rgba(147,51,234,0.65)] transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {loading
                  ? 'Verifying...'
                  : mode === 'signup'
                  ? 'Create Account & Get My ID'
                  : 'Sign In'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

interface UploadScriptModalProps {
  isOpen: boolean;
  authToken: string | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onUploaded: () => void;
}

export function UploadScriptModal({
  isOpen,
  authToken,
  onClose,
  onRequireLogin,
  onUploaded,
}: UploadScriptModalProps) {
  const [title, setTitle] = useState('');
  const [gameName, setGameName] = useState('');
  const [category, setCategory] = useState<ScriptCategory>('Universal Scripts');
  const [description, setDescription] = useState('');
  const [loadstring, setLoadstring] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [keyless, setKeyless] = useState(true);
  const [mobileCompatible, setMobileCompatible] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onClose();
      onRequireLogin();
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/scripts/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title,
          gameName,
          category,
          description,
          loadstring,
          sourceUrl,
          keyless,
          mobileCompatible,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit script.');
        return;
      }
      setStatusMsg(data.message || 'Submitted successfully.');
      setTitle('');
      setGameName('');
      setDescription('');
      setLoadstring('');
      setSourceUrl('');
      onUploaded();
    } catch {
      setErrorMsg('Network error submitting script.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040108]/90 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-purple-500/35 bg-white p-6 shadow-[0_24px_80px_-20px_rgba(124,58,237,0.45)] dark:bg-[#120A22] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4">
          <div>
            <p className="text-xs font-semibold text-purple-700 dark:text-purple-300">
              Community Submission
            </p>
            <h2
              id="upload-modal-title"
              className="mt-1 font-display text-xl font-bold text-zinc-900 dark:text-white"
            >
              Upload Script to ZERO MERCY
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close upload dialog"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-200 text-zinc-700 hover:border-purple-500 hover:bg-purple-50 dark:border-purple-500/30 dark:text-purple-200 dark:hover:bg-purple-900/40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!authToken ? (
          <div className="py-6 text-center">
            <Upload className="mx-auto h-8 w-8 text-purple-500 dark:text-purple-300" />
            <p className="mt-3 text-sm text-zinc-700 dark:text-purple-100">
              Sign in with your ZERO MERCY account to submit scripts for verification.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequireLogin();
              }}
              className="mt-4 h-10 rounded-xl bg-gradient-to-r from-purple-700 to-violet-600 px-5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
            >
              Sign In to Upload
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-3 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                  Script Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Blox Fruits Auto Quest"
                  className="mt-1 h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                  Roblox Game Name
                </label>
                <input
                  type="text"
                  required
                  value={gameName}
                  onChange={(e) => setGameName(e.target.value)}
                  placeholder="Blox Fruits"
                  className="mt-1 h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ScriptCategory)}
                  className="mt-1 h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                >
                  {SCRIPT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                  Original Source URL (Optional)
                </label>
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://zeromercy.app/script/..."
                  className="mt-1 h-10 w-full rounded-xl border border-purple-200 bg-white px-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe included features and executor support..."
                className="mt-1 w-full rounded-xl border border-purple-200 bg-white p-3 text-sm text-zinc-900 focus:border-purple-500 focus:outline-none dark:border-purple-500/25 dark:bg-[#080412] dark:text-purple-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-purple-200">
                Lua Loadstring or Script Code
              </label>
              <textarea
                rows={4}
                required
                value={loadstring}
                onChange={(e) => setLoadstring(e.target.value)}
                placeholder='loadstring(game:HttpGet("..."))()'
                className="mt-1 w-full rounded-xl border border-purple-200 bg-[#080412] p-3 font-mono text-xs text-purple-100 focus:border-purple-500 focus:outline-none dark:border-purple-500/25"
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-zinc-700 dark:text-purple-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keyless}
                  onChange={(e) => setKeyless(e.target.checked)}
                  className="accent-purple-600"
                />
                <span>Keyless Script</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mobileCompatible}
                  onChange={(e) => setMobileCompatible(e.target.checked)}
                  className="accent-purple-600"
                />
                <span>Mobile Compatible</span>
              </label>
            </div>

            {errorMsg && <p className="text-xs font-medium text-rose-500">{errorMsg}</p>}
            {statusMsg && <p className="text-xs font-medium text-emerald-400">{statusMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="h-10 w-full rounded-xl bg-gradient-to-r from-purple-700 via-violet-600 to-purple-600 text-xs font-bold text-white shadow-[0_8px_24px_-8px_rgba(147,51,234,0.65)] hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Script for Review'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
