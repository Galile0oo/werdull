import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { ALL_COUNTRIES, CountryOption } from '../data/countries';
import {
  checkUsernameAvailability,
  normalizeUsername,
} from '../utils/auth';
import { CountrySelect } from './CountrySelect';
import { WerdullLogo } from './WerdullLogo';

interface AuthPortalProps {
  knownUsernames?: string[];
  onSignUp: (payload: {
    username: string;
    password: string;
    country: CountryOption;
  }) => Promise<{ ok: boolean; error?: string }>;
  onLogIn: (payload: {
    identifier: string;
    password: string;
    twoFactorCode?: string;
  }) => Promise<{ ok: boolean; requires2fa?: boolean; error?: string }>;
}

const SHOWCASE_ROWS = [
  [
    { ch: 'W', st: 'correct' },
    { ch: 'E', st: 'absent' },
    { ch: 'R', st: 'present' },
    { ch: 'D', st: 'absent' },
    { ch: 'S', st: 'absent' },
  ],
  [
    { ch: 'W', st: 'correct' },
    { ch: 'O', st: 'correct' },
    { ch: 'R', st: 'correct' },
    { ch: 'L', st: 'present' },
    { ch: 'D', st: 'present' },
  ],
  [
    { ch: 'W', st: 'correct' },
    { ch: 'E', st: 'correct' },
    { ch: 'R', st: 'correct' },
    { ch: 'D', st: 'correct' },
    { ch: 'U', st: 'absent' },
  ],
] as const;

export function AuthPortal({
  knownUsernames = [],
  onSignUp,
  onLogIn,
}: AuthPortalProps) {
  const [tab, setTab] = useState<'signup' | 'login'>('signup');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [needs2fa, setNeeds2fa] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [country, setCountry] = useState<CountryOption>(
    () => ALL_COUNTRIES.find((c) => c.code === 'US') || ALL_COUNTRIES[0]
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const liveUsernameCheck = useMemo(() => {
    if (tab !== 'signup' || identifier.length === 0) return null;
    return checkUsernameAvailability(identifier, knownUsernames);
  }, [knownUsernames, tab, identifier]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    if (tab === 'signup') {
      const normalized = normalizeUsername(identifier);
      setIdentifier(normalized);
      const check = checkUsernameAvailability(normalized, knownUsernames);
      if (!check.valid || !check.available) {
        setSubmitError(
          check.error || 'Please choose a valid, available username.'
        );
        return;
      }
      if (password.length < 6) {
        setSubmitError('Password must be at least 6 characters.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await onSignUp({
          username: normalized,
          password,
          country,
        });
        if (!res.ok) {
          setSubmitError(res.error || 'Unable to create account.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!identifier.trim()) {
      setSubmitError('Enter your username or email to log in.');
      return;
    }
    if (!password) {
      setSubmitError('Enter your password to log in.');
      return;
    }
    if (needs2fa && !twoFactorCode.trim()) {
      setSubmitError(
        'Enter your 6-digit authenticator code or backup recovery code.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await onLogIn({
        identifier: identifier.trim(),
        password,
        twoFactorCode: needs2fa ? twoFactorCode.trim() : undefined,
      });
      if (!res.ok) {
        if (res.requires2fa) {
          setNeeds2fa(true);
          setSubmitError(res.error || null);
        } else {
          setSubmitError(res.error || 'Invalid username/email or password.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-[1.05fr_440px] gap-8 lg:gap-12 items-center">
        {/* Left Editorial / Arena Showcase */}
        <section className="space-y-6">
          <div className="flex items-center gap-3">
            <WerdullLogo size={46} />
            <div>
              <div className="font-display font-bold text-3xl tracking-tight text-[var(--text-primary)] leading-none">
                Werdull
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-1">
                Competitive Elo Word Arena
              </div>
            </div>
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-[var(--text-primary)] leading-tight text-balance max-w-xl">
            Solve smarter, climb the ladder, and master 5, 6, and 7-letter word duels.
          </h1>

          <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-lg">
            Play unlimited Ranked matches with dynamic Elo word scaling, tactical endgame puzzles, full post-game move analysis, clubs, and Arena tournaments.
          </p>

          {/* Compact Visual Board Preview */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 max-w-md space-y-4">
            <div className="flex flex-col items-center gap-1.5">
              {SHOWCASE_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex items-center gap-1.5">
                  {row.map((cell, cIdx) => (
                    <div
                      key={cIdx}
                      style={{
                        backgroundColor:
                          cell.st === 'correct'
                            ? 'var(--tile-correct)'
                            : cell.st === 'present'
                            ? 'var(--tile-present)'
                            : 'var(--tile-absent)',
                      }}
                      className="w-10 h-10 rounded-md font-mono font-bold text-base text-white flex items-center justify-center"
                    >
                      {cell.ch}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div>
                <div className="text-[var(--text-muted)]">Rating Ladder</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span>CM to SGM</span>
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Board Lengths</div>
                <div className="font-semibold font-mono text-[var(--text-primary)] mt-0.5">
                  5L · 6L · 7L
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Game Review</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>CAPS Engine</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-7 space-y-5 shadow-2xl">
          <div
            role="tablist"
            aria-label="Account Authentication"
            className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => {
                setTab('signup');
                setNeeds2fa(false);
                setTwoFactorCode('');
                setSubmitError(null);
              }}
              style={
                tab === 'signup'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                  : undefined
              }
              className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'signup'
                  ? ''
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sign Up</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setNeeds2fa(false);
                setTwoFactorCode('');
                setSubmitError(null);
              }}
              style={
                tab === 'login'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                  : undefined
              }
              className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'login'
                  ? ''
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Log In</span>
            </button>
          </div>

          <div>
            <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
              {tab === 'signup'
                ? 'Create Your Werdull Account'
                : needs2fa
                ? 'Two-Factor Verification'
                : 'Welcome Back'}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {tab === 'signup'
                ? 'Choose a unique handle (3–18 chars: letters, numbers, single spaces, _ - ! ? .).'
                : needs2fa
                ? 'Enter the 6-digit authenticator code or one of your backup recovery codes.'
                : 'Sign in with your Werdull username or email and password.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!needs2fa && (
              <>
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    {tab === 'signup' ? 'Username' : 'Username or Email'}
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    maxLength={tab === 'signup' ? 32 : 80}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (submitError) setSubmitError(null);
                    }}
                    onBlur={() => {
                      if (tab === 'signup' && identifier.trim()) {
                        setIdentifier((v) => normalizeUsername(v));
                      }
                    }}
                    placeholder={
                      tab === 'signup'
                        ? 'e.g. Tactics Pro!'
                        : 'e.g. Tactics Pro! or you@example.com'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  />

                  {tab === 'signup' && liveUsernameCheck && (
                    <div
                      role="status"
                      data-testid="username-validation-feedback"
                      className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                        liveUsernameCheck.valid && liveUsernameCheck.available
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {liveUsernameCheck.valid && liveUsernameCheck.available ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Username is available
                            {liveUsernameCheck.normalized !== identifier && (
                              <span className="text-[var(--text-secondary)]">
                                {' '}
                                (saved as &ldquo;{liveUsernameCheck.normalized}&rdquo;)
                              </span>
                            )}
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{liveUsernameCheck.error}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={
                        tab === 'signup' ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      placeholder={
                        tab === 'signup' ? 'At least 6 characters' : 'Enter password'
                      }
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            {tab === 'login' && needs2fa && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Account:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {identifier}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNeeds2fa(false);
                      setTwoFactorCode('');
                      setSubmitError(null);
                    }}
                    className="text-[var(--accent)] hover:underline font-medium"
                  >
                    Change
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="auth-2fa-code"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Authenticator or Backup Code
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-2fa-code"
                      type="text"
                      value={twoFactorCode}
                      onChange={(e) => {
                        setTwoFactorCode(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      placeholder="6-digit code or XXXX-XXXX"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-country-btn"
                  className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Country Flag
                </label>
                <CountrySelect
                  id="auth-country-btn"
                  value={country.code}
                  onChange={setCountry}
                />
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                data-testid="auth-submit-error"
                className="px-3.5 py-2.5 rounded-lg bg-rose-950/50 border border-rose-700/60 text-xs text-rose-200 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
              className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              {submitting
                ? tab === 'signup'
                  ? 'Creating Account...'
                  : 'Logging In...'
                : tab === 'signup'
                ? 'Create Account & Play'
                : needs2fa
                ? 'Verify & Log In'
                : 'Log In to Werdull'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
