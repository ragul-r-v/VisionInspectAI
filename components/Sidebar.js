import Link from 'next/link';
import { useRouter } from 'next/router';

function IconGrid() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconScan() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <path d="M4 19h16M7 16V9M12 16V5M17 16v-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconDocument() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <path d="M14 3v4a1 1 0 0 0 1 1h4" strokeLinejoin="round" />
      <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" strokeLinejoin="round" />
      <path d="M9 13h6M9 17h4" strokeLinecap="round" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" strokeLinecap="round" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" />
    </svg>
  );
}

function IconCpu() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" strokeLinecap="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4 shrink-0">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ENGINEER_GROUPS = [
  {
    title: 'Inspect',
    items: [
      { href: '/dashboard', label: 'Overview', Icon: IconGrid },
      { href: '/inspection', label: 'Run Inspection', Icon: IconScan },
      { href: '/reports', label: 'Reports', Icon: IconDocument },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/model-metrics', label: 'AI Metrics', Icon: IconCpu },
      { href: '/settings', label: 'Settings', Icon: IconSettings },
    ],
  },
];

const SUPERVISOR_GROUPS = [
  {
    title: 'Monitor',
    items: [
      { href: '/dashboard', label: 'Overview', Icon: IconGrid },
      { href: '/inspection', label: 'Run Inspection', Icon: IconScan },
      { href: '/analytics', label: 'Analytics', Icon: IconChart },
      { href: '/reports', label: 'Reports', Icon: IconDocument },
    ],
  },
  {
    title: 'Admin',
    items: [
      { href: '/users', label: 'Users', Icon: IconUsers },
      { href: '/model-metrics', label: 'AI Metrics', Icon: IconCpu },
      { href: '/settings', label: 'Settings', Icon: IconSettings },
    ],
  },
];

export default function Sidebar({ role, username, onLogout, onNavigate, onClose }) {
  const router = useRouter();
  const isSupervisor = role === 'factory_supervisor';
  const groups = isSupervisor ? SUPERVISOR_GROUPS : ENGINEER_GROUPS;
  const initial = (username || 'R').charAt(0).toUpperCase();

  return (
    <aside className="flex flex-col w-64 h-full bg-sidebar border-r border-borderline shrink-0">
      {/* Brand header */}
      <div className="px-5 h-16 flex items-center justify-between border-b border-borderline">
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm text-[#041016] bg-gradient-to-br from-cyan-accent to-emerald-ok shadow-glowCyan">
            V
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink tracking-tight leading-none truncate">
              VisionInspect AI
            </p>
            <p className="text-[11px] text-muted mt-1 leading-none truncate">
              {isSupervisor ? 'Admin Console' : 'Inspection Console'}
            </p>
          </div>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-lg text-muted hover:text-ink hover:bg-elevated"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-mono uppercase tracking-[0.16em] text-muted">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ href, label, Icon }) => {
                const isActive = router.pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-cyan-accent/12 text-cyan-bright border border-cyan-accent/25'
                        : 'text-subtle border border-transparent hover:text-ink hover:bg-elevated'
                    }`}
                  >
                    <Icon />
                    <span className="truncate">{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Owner / Profile card */}
      <div className="p-3 border-t border-borderline space-y-2">
        <div className="rounded-xl bg-card border border-borderline p-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-elevated border border-borderhi flex items-center justify-center text-sm font-semibold text-cyan-bright shrink-0">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-ink truncate">
                {isSupervisor ? 'Ragul R V' : 'Engineer'}
              </span>
              <span
                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                  isSupervisor
                    ? 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
                    : 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                }`}
              >
                {isSupervisor ? 'Admin' : 'User'}
              </span>
            </div>
            <p className="text-[11px] font-mono text-muted truncate mt-0.5" title={username}>
              {username || 'Signed in'}
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-medium text-subtle hover:text-coral-bright hover:bg-coral-alert/10 transition-colors"
        >
          <IconLogout />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
