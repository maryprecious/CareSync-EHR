import { useEffect, useState } from 'react';
import { Mail, Lock, AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { AuthUser, DemoAccountSummary } from '@caresync/shared';
import { apiClient, storeSession } from '../../lib/apiClient';
import { roleLabel } from '../../lib/format';
import { BrandMark } from '../../components/Shell/TopPillNav';

interface LoginViewProps {
  onAuthenticated: (user: AuthUser) => void;
}

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [accounts, setAccounts] = useState<DemoAccountSummary[]>([]);
  const [email, setEmail] = useState('dr.boateng@caresync.demo');
  const [password, setPassword] = useState('CareSync2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiClient.getDemoAccounts().then(setAccounts).catch(() => {});
  }, []);

  async function handleSubmit(targetEmail = email, targetPassword = password) {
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

  return (
    <div className="min-h-screen bg-surface grid lg:grid-cols-12">
      {/* Left Burgundy Editorial Brand Panel */}
      <div className="lg:col-span-5 bg-[#7C1933] text-white p-10 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3 relative z-10">
          <BrandMark size={36} inverted />
          <span className="text-xl font-bold tracking-tight">CareSync</span>
        </div>

        {/* Clean geometric pulse / clinical waveform artwork */}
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

      {/* Right Pure White Sign-In Form */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center px-6 py-12 bg-surface">
        <div className="w-full max-w-[420px] space-y-7">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">
              Sign in to CareSync
            </h1>
            <p className="text-sm text-ink-muted mt-1.5">
              Enter your clinical credentials or choose a synthetic role below.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            className="space-y-4"
          >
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
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {accounts.length > 0 && (
            <div className="pt-5 border-t border-line">
              <div className="text-xs font-medium text-ink-muted mb-3">
                Quick role access
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {accounts.map((acc, idx) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.demoPassword);
                      handleSubmit(acc.email, acc.demoPassword);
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
            </div>
          )}

          <p className="text-[11.5px] text-ink-muted text-center">
            Synthetic demo data — no real patient information
          </p>
        </div>
      </div>
    </div>
  );
}
