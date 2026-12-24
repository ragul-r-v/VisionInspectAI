import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Sidebar from './Sidebar';
import { checkBackendHealth } from '../lib/api';

const PUBLIC_ROUTES = ['/', '/login'];

const ROUTE_TITLES = {
  '/dashboard': { title: 'Overview', hint: 'Quality KPIs & line status' },
  '/inspection': { title: 'Run Inspection', hint: 'Upload image & detect defects' },
  '/analytics': { title: 'Analytics', hint: 'Trends & line risk' },
  '/reports': { title: 'Reports', hint: 'History & PDF exports' },
  '/users': { title: 'Users & Access', hint: 'Manage team accounts' },
  '/model-metrics': { title: 'AI Metrics', hint: '15 MVTec AD models' },
  '/settings': { title: 'Account Settings', hint: 'Credentials & connection' },
};

export default function AppLayout({ children }) {
  const router = useRouter();
  const [role, setRole] = useState(null);
  const [username, setUsername] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [backendOnline, setBackendOnline] = useState(null);
  const isPublicPage = PUBLIC_ROUTES.includes(router.pathname);

  useEffect(() => {
    const token = localStorage.getItem('vi_token');
    const demoFlag = localStorage.getItem('vi_demo') === 'true';
    const storedRole = localStorage.getItem('vi_role');
    const storedUsername = localStorage.getItem('vi_username');

    // Allow /inspection?demo=1 directly from any public link
    if (router.pathname === '/inspection' && router.query.demo === '1' && !demoFlag) {
      localStorage.setItem('vi_demo', 'true');
      localStorage.setItem('vi_token', 'demo');
      localStorage.setItem('vi_role', 'quality_engineer');
      localStorage.setItem('vi_username', 'demo@visioninspect.ai');
      setIsDemo(true);
      setRole('quality_engineer');
      setUsername('demo@visioninspect.ai');
      return;
    }

    if (!isPublicPage && !token && !demoFlag) {
      router.replace('/login');
      return;
    }

    if (token || demoFlag) {
      setIsDemo(demoFlag);
      setRole(storedRole || 'quality_engineer');
      setUsername(storedUsername || (demoFlag ? 'demo@visioninspect.ai' : ''));
    }
  }, [router, isPublicPage]);

  useEffect(() => {
    if (isPublicPage || isDemo) return;
    let mounted = true;
    async function ping() {
      const ok = await checkBackendHealth();
      if (mounted) setBackendOnline(ok);
    }
    ping();
    const timer = setInterval(ping, 25000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [isPublicPage, isDemo, router.pathname]);

  function handleLogout() {
    localStorage.removeItem('vi_token');
    localStorage.removeItem('vi_role');
    localStorage.removeItem('vi_username');
    localStorage.removeItem('vi_demo');
    setIsDemo(false);
    router.push('/login');
  }

  if (isPublicPage) {
    return <>{children}</>;
  }

  if (!role) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-subtle font-mono">
          <span className="w-4 h-4 border-2 border-borderhi border-t-cyan-accent rounded-full animate-spin" />
          Loading VisionInspect AI…
        </div>
      </div>
    );
  }

  const routeMeta = ROUTE_TITLES[router.pathname] || { title: 'VisionInspect AI', hint: '' };

  return (
    <div className="flex min-h-screen bg-obsidian text-ink font-body">
      {/* Desktop sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen">
        <Sidebar role={role} username={username} onLogout={handleLogout} />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full">
            <Sidebar
              role={role}
              username={username}
              onLogout={handleLogout}
              onNavigate={() => setMobileOpen(false)}
              onClose={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top utility bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-borderline px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg border border-borderline bg-card text-subtle hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-ink truncate">{routeMeta.title}</span>
                {routeMeta.hint && (
                  <span className="hidden sm:inline text-xs text-muted truncate">
                    / {routeMeta.hint}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isDemo ? (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border border-amber-warn/35 text-amber-warn bg-amber-warn/10">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-warn" />
                <span>Demo Mode</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ml-1 underline hover:opacity-80"
                >
                  Exit
                </button>
              </div>
            ) : (
              /* Live API status */
              <div
                title={
                  backendOnline === null
                    ? 'Checking API connection'
                    : backendOnline
                    ? 'FastAPI backend is reachable'
                    : 'FastAPI backend is offline — start uvicorn on port 8000'
                }
                className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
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
                  ? 'Checking API'
                  : backendOnline
                  ? 'API Online'
                  : 'API Offline'}
              </div>
            )}

            {router.pathname !== '/inspection' && (
              <Link href="/inspection" className="vi-btn-primary text-xs px-3 py-1.5">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-3.5 h-3.5">
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
                <span className="hidden sm:inline">New Inspection</span>
                <span className="sm:hidden">Inspect</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page body */}
        <div className="flex-1 flex flex-col min-w-0 animate-fade-in">
          {children}
        </div>
      </div>
    </div>
  );
}
