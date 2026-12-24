import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { API_URL, checkBackendHealth, loginUser } from '../lib/api';

export default function Login() {
  const router = useRouter();
  const [role, setRole] = useState('factory_supervisor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [backendOnline, setBackendOnline] = useState(null);

  useEffect(() => {
    let active = true;
    checkBackendHealth().then((ok) => {
      if (active) setBackendOnline(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginUser(email, password, role);
      localStorage.removeItem('vi_demo');
      localStorage.setItem('vi_token', data.access_token);
      localStorage.setItem('vi_role', data.role);
      localStorage.setItem('vi_username', data.email);
      router.push('/dashboard');
    } catch (err) {
      setError(err.message || 'Unable to sign in. Verify your credentials and backend connection.');
    } finally {
      setLoading(false);
    }
  }

  function handleTryDemo() {
    localStorage.setItem('vi_demo', 'true');
    localStorage.setItem('vi_token', 'demo');
    localStorage.setItem('vi_role', 'quality_engineer');
    localStorage.setItem('vi_username', 'demo@visioninspect.ai');
    router.push('/inspection?demo=1');
  }

  return (
    <div className="min-h-screen bg-obsidian bg-subtleGrid bg-grid text-ink flex flex-col">
      {/* Minimal header */}
      <div className="px-6 py-5 flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm text-subtle hover:text-ink transition-colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <path d="M19 12H5M11 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to overview
        </Link>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs border ${
            backendOnline === null
              ? 'border-borderline text-muted bg-card'
              : backendOnline
              ? 'border-emerald-ok/30 text-emerald-bright bg-emerald-ok/10'
              : 'border-coral-alert/35 text-coral-bright bg-coral-alert/10'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              backendOnline === null
                ? 'bg-muted animate-pulse'
                : backendOnline
                ? 'bg-emerald-ok'
                : 'bg-coral-alert'
            }`}
          />
          {backendOnline === null
            ? 'Checking backend…'
            : backendOnline
            ? 'Backend online'
            : 'Backend offline'}
        </div>
      </div>

      {/* Main split container */}
      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 vi-card overflow-hidden">
          {/* Left brand panel */}
          <div className="hidden md:flex md:col-span-5 flex-col justify-between p-8 bg-elevated border-r border-borderline relative overflow-hidden">
            <div className="absolute inset-0 bg-radialGlow pointer-events-none" />
            <div className="relative">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm text-white bg-ink">
                  V
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">VisionInspect AI</p>
                  <p className="text-[11px] text-muted">Ragul R V · Portfolio Edition</p>
                </div>
              </div>

              <h2 className="text-2xl font-bold tracking-tight mt-8 leading-snug">
                Precision quality control, in one quiet console.
              </h2>
              <p className="text-sm text-subtle mt-3 leading-relaxed">
                Upload industrial part images, inspect pixel-level anomaly heatmaps,
                and manage plant-wide reports and team access.
              </p>
            </div>

            <div className="relative space-y-2.5 text-xs text-subtle pt-6 border-t border-borderline">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-accent" />
                15 trained MVTec AD defect models
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-ok" />
                JWT-secured admin & engineer roles
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-warn" />
                Persisted rework & escalation queue
              </div>
            </div>
          </div>

          {/* Right sign-in form */}
          <div className="md:col-span-7 p-6 sm:p-10">
            <div className="mb-6">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Sign in to Console</h1>
              <p className="text-sm text-subtle mt-1">
                {role === 'factory_supervisor'
                  ? 'Admin access — full analytics, user management, and inspection controls.'
                  : 'Quality Engineer access — auto-registers on first sign-in.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Role selector */}
              <div>
                <span className="vi-label">Account Mode</span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRole('factory_supervisor');
                      setError('');
                    }}
                    className={`rounded-lg border p-3 text-left transition-all ${
                      role === 'factory_supervisor'
                        ? 'border-cyan-accent bg-cyan-accent/10 text-ink'
                        : 'border-borderline bg-obsidian text-subtle hover:border-borderhi'
                    }`}
                  >
                    <p className="text-xs font-semibold">Admin · Supervisor</p>
                    <p className="text-[11px] text-muted mt-0.5">Full console access</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRole('quality_engineer');
                      setError('');
                    }}
                    className={`rounded-lg border p-3 text-left transition-all ${
                      role === 'quality_engineer'
                        ? 'border-emerald-ok bg-emerald-ok/10 text-ink'
                        : 'border-borderline bg-obsidian text-subtle hover:border-borderhi'
                    }`}
                  >
                    <p className="text-xs font-semibold">Quality Engineer</p>
                    <p className="text-[11px] text-muted mt-0.5">Inspect & view reports</p>
                  </button>
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="vi-label" htmlFor="login-email">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={role === 'factory_supervisor' ? 'ragul@gmail.com' : 'you@company.com'}
                  className="vi-input"
                />
              </div>

              {/* Password */}
              <div>
                <label className="vi-label" htmlFor="login-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="vi-input pr-16"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-muted hover:text-ink"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              {backendOnline === false && (
                <div className="rounded-lg border border-amber-warn/35 bg-amber-warn/10 px-3.5 py-2.5 text-xs text-amber-warn leading-relaxed">
                  Cannot reach backend at <span className="font-mono">{API_URL}</span>. Start the FastAPI server before signing in.
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-coral-alert/40 bg-coral-alert/10 px-3.5 py-2.5 text-xs text-coral-bright">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="vi-btn-primary w-full py-2.5">
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in…
                  </>
                ) : (
                  `Sign in as ${role === 'factory_supervisor' ? 'Admin' : 'Engineer'}`
                )}
              </button>
            </form>

            {/* Instant zero-backend Demo Mode CTA */}
            <div className="mt-5 pt-5 border-t border-borderline space-y-2.5">
              <button
                type="button"
                onClick={handleTryDemo}
                className="vi-btn-secondary w-full py-2.5 border-emerald-ok/40 text-emerald-bright hover:bg-emerald-ok/10"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                  <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" stroke="none" />
                </svg>
                Try Live Demo (No Backend Needed)
              </button>
              <p className="text-[11px] text-muted text-center">
                Explores 4 real pre-computed results &amp; heatmaps (bottle, hazelnut, metal nut, screw).
              </p>
            </div>

            <p className="text-[11px] text-muted mt-4 leading-relaxed">
              Owner admin email: <span className="font-mono text-subtle">ragul@gmail.com</span>. Change your email or password anytime from <span className="text-subtle">Settings</span> after signing in.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
