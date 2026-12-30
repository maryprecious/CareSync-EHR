import { useEffect, useState } from 'react';
import {
  Mail,
  Lock,
  AlertCircle,
  Eye,
  EyeOff,
  User,
  Building2,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AuthUser, DemoAccountSummary, UserRole } from '@caresync/shared';
import { apiClient, storeSession } from '../../lib/apiClient';
import { roleLabel } from '../../lib/format';
import { BrandMark } from '../../components/Shell/TopPillNav';

interface LoginViewProps {
  onAuthenticated: (user: AuthUser) => void;
}

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'PHYSICIAN', label: 'Physician' },
  { value: 'NURSE', label: 'Nurse' },
  { value: 'PHARMACIST', label: 'Pharmacist' },
  { value: 'MEDICAL_VA', label: 'Medical Virtual Assistant' },
  { value: 'ADMIN', label: 'Administrator' },
];

const FACILITY_OPTIONS = [
  { value: 'fac-central', label: 'Central General Hospital' },
  { value: 'fac-westside', label: 'Westside Community Clinic' },
  { value: 'fac-harbor', label: 'Harborview District Pharmacy' },
];

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [accounts, setAccounts] = useState<DemoAccountSummary[]>([]);
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('PHYSICIAN');
  const [facilityId, setFacilityId] = useState('fac-central');

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiClient.getDemoAccounts().then(setAccounts).catch(() => {});
  }, []);

  function switchMode(next: 'signin' | 'register') {
    setMode(next);
    setError(null);
  }

  async function handleSignIn(targetEmail = email, targetPassword = password) {
    setError(null);
    setLoading(true);
    try {
      const result = await apiClient.login(targetEmail, targetPassword);
      storeSession(result.token, result.user);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister() {
    setError(null);
    setLoading(true);
    try {
      const result = await apiClient.register({
        fullName,
        email,
        password,
        role,
        facilityId,
      });
      storeSession(result.token, result.user);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface grid lg:grid-cols-12">
      {/* Left Burgundy Editorial Brand Panel */}
      <div className="lg:col-span-5 bg-[#7C1933] text-white p-10 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <BrandMark size={36} inverted />
          <span className="text-xl font-bold tracking-tight">CareSync</span>
        </div>

        <div className="my-12 relative z-10">
          <svg
            viewBox="0 0 420 180"
            className="w-full max-w-sm opacity-90"
            fill="none"
            aria-hidden="true"
          >
            <rect x="0" y="16" width="160" height="88" rx="14" fill="rgba(255,255,255,0.09)" />
            <rect x="20" y="38" width="64" height="8" rx="4" fill="rgba(255,255,255,0.5)" />
            <rect x="20" y="58" width="112" height="6" rx="3" fill="rgba(255,255,255,0.24)" />
            <rect x="20" y="74" width="84" height="6" rx="3" fill="rgba(255,255,255,0.24)" />

            <rect x="184" y="36" width="212" height="106" rx="14" fill="rgba(255,255,255,0.12)" />
            <path
              d="M204 92h40l14-32 18 58 18-38 14 12h68"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="294" cy="80" r="5" fill="#F9D5DE" />
            <rect x="204" y="118" width="76" height="6" rx="3" fill="rgba(255,255,255,0.32)" />
            <rect x="292" y="118" width="44" height="6" rx="3" fill="rgba(255,255,255,0.2)" />
          </svg>
        </div>

        <div className="relative z-10 space-y-2.5 max-w-sm">
          <h2 className="text-[26px] font-semibold tracking-tight leading-snug">
            Coordinated clinical care across every site
          </h2>
          <p className="text-sm text-white/75 leading-relaxed">
            Patient charts, pharmacy safety verification, and multi-site sync in one calm workspace.
          </p>
        </div>
      </div>

      {/* Right Sign-In / Registration Form */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center px-6 py-12 bg-surface">
        <div className="w-full max-w-[420px] space-y-6">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">
              {mode === 'signin' ? 'Sign in to CareSync' : 'Create your account'}
            </h1>
            <p className="text-sm text-ink-muted mt-1.5">
              {mode === 'signin'
                ? 'Enter your email and password to access the workspace.'
                : 'Set up your own email, password, role, and clinical site.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 rounded-lg bg-subtle border border-line"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`h-9 rounded-md text-sm font-medium transition-colors ${
                mode === 'signin'
                  ? 'bg-surface text-ink shadow-sm border border-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`h-9 rounded-md text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-surface text-ink shadow-sm border border-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Create account
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === 'signin') {
                handleSignIn();
              } else {
                handleRegister();
              }
            }}
            className="space-y-4"
          >
            {mode === 'register' && (
              <div>
                <label htmlFor="fullName" className="block text-[13px] font-medium text-ink mb-1.5">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="fullName"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    placeholder="e.g. Jordan Mensah"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:border-accent"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-[13px] font-medium text-ink mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@hospital.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-[13px] font-medium text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 6 : undefined}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'signin' ? 'Enter your password' : 'At least 6 characters'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-11 pl-10 pr-10 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:border-accent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="role" className="block text-[13px] font-medium text-ink mb-1.5">
                    Role
                  </label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="role"
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full h-11 pl-10 pr-3 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:border-accent"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="facility" className="block text-[13px] font-medium text-ink mb-1.5">
                    Facility
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="facility"
                      value={facilityId}
                      onChange={(e) => setFacilityId(e.target.value)}
                      className="w-full h-11 pl-10 pr-3 rounded-lg bg-surface border border-line-strong text-ink text-sm focus:outline-none focus:border-accent"
                    >
                      {FACILITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 text-xs text-critical bg-critical-bg rounded-lg px-3 py-2.5 border border-line">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              {loading
                ? mode === 'signin'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>

          <p className="text-sm text-ink-muted text-center">
            {mode === 'signin' ? (
              <>
                New to CareSync?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-accent hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-accent hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>

          {mode === 'signin' && accounts.length > 0 && (
            <div className="pt-4 border-t border-line">
              <button
                type="button"
                aria-expanded={showDemoAccounts}
                onClick={() => setShowDemoAccounts((open) => !open)}
                className="w-full flex items-center justify-between text-xs font-medium text-ink-muted hover:text-ink transition-colors py-1"
              >
                <span>Sample demo accounts</span>
                {showDemoAccounts ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showDemoAccounts && (
                <div className="grid grid-cols-2 gap-2.5 mt-3">
                  {accounts.map((acc, idx) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword(acc.demoPassword);
                        handleSignIn(acc.email, acc.demoPassword);
                      }}
                      className={`text-left px-3.5 py-2.5 rounded-lg bg-surface border border-line hover:border-accent/40 hover:bg-accent-tint/60 transition-colors ${
                        accounts.length % 2 === 1 && idx === accounts.length - 1 ? 'col-span-2' : ''
                      }`}
                    >
                      <div className="text-[13px] font-semibold text-ink truncate">
                        {roleLabel(acc.role)}
                      </div>
                      <div className="text-xs text-ink-muted truncate">{acc.fullName}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="text-[11.5px] text-ink-muted text-center">
            Sample records only — no real patient data
          </p>
        </div>
      </div>
    </div>
  );
}
