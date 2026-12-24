import { useEffect, useState } from 'react';
import Link from 'next/link';
import DefectBreakdown from '../components/DefectBreakdown';
import SupervisorOverview from '../components/SupervisorOverview';
import { getInspectionHistory, getAnalytics } from '../lib/api';
import { getDemoAnalytics, getDemoHistory, isDemoMode } from '../lib/demoData';

function StatCard({ label, value, color = 'text-ink', hint }) {
  return (
    <div className="vi-card p-5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 ${color}`}>
        {value ?? '—'}
      </p>
      {hint && <p className="text-[11px] text-muted mt-1">{hint}</p>}
    </div>
  );
}

function EngineerOverview({ analytics, rows }) {
  const total = analytics?.total_images ?? 0;
  const passed = analytics?.normal_count ?? 0;
  const rejected = analytics?.defect_count ?? 0;
  const rate = total > 0 ? ((passed / total) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Inspections Run" value={total} hint="Your total checks" />
        <StatCard label="Passed" value={passed} color="text-emerald-bright" hint="Within threshold" />
        <StatCard label="Rejected" value={rejected} color="text-coral-bright" hint="Defects detected" />
        <StatCard label="Pass Rate" value={`${rate}%`} color="text-cyan-bright" hint="Personal yield" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 vi-card p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden">
          <div className="absolute inset-0 bg-radialGlow pointer-events-none" />
          <div className="relative">
            <span className="vi-badge border-cyan-accent/30 text-cyan-bright bg-cyan-accent/10">
              Quick Action
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight mt-3">
              Run a new defect inspection
            </h2>
            <p className="text-sm text-subtle mt-2 max-w-lg leading-relaxed">
              Pick one of 15 MVTec AD categories (or Auto-Detect), upload a product
              photo, and get heatmaps, severity scores, and an exportable PDF report.
            </p>
          </div>
          <div className="relative flex flex-wrap gap-3">
            <Link href="/inspection" className="vi-btn-primary px-6 py-2.5">
              Open Inspection Console →
            </Link>
            <Link href="/reports" className="vi-btn-secondary px-5 py-2.5">
              View Past Reports
            </Link>
          </div>
        </div>

        <DefectBreakdown rows={rows} />
      </div>

      {rows.length > 0 && (
        <div className="vi-card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-borderline">
            <h2 className="text-base font-semibold text-ink">Recent Inspections</h2>
            <Link href="/reports" className="text-xs text-cyan-bright hover:underline">
              View all →
            </Link>
          </div>
          <div className="divide-y divide-borderline">
            {rows.slice(0, 6).map((row) => (
              <div
                key={row.inspectionId}
                className="flex items-center justify-between gap-3 px-6 py-3 text-sm"
              >
                <span className="text-ink truncate max-w-[200px]" title={row.fileName}>
                  {row.fileName}
                </span>
                <span className="text-muted font-mono text-xs capitalize">
                  {row.productCategory}
                </span>
                <span
                  className={`vi-badge font-mono text-[10px] ${
                    row.decision === 'Pass'
                      ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                      : 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
                  }`}
                >
                  {row.decision}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const [role, setRole] = useState(null);
  const [username, setUsername] = useState('');
  const [rows, setRows] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    setRole(localStorage.getItem('vi_role') || 'quality_engineer');
    setUsername(localStorage.getItem('vi_username') || '');
  }, []);

  useEffect(() => {
    if (!role || role === 'factory_supervisor') return;
    async function load() {
      if (isDemoMode()) {
        const history = getDemoHistory();
        setRows(
          history.map((item) => ({
            inspectionId: item.id,
            fileName: item.image_name,
            productCategory: item.category,
            prediction: item.defect,
            decision: item.result === 'PASS' ? 'Pass' : 'Reject',
          }))
        );
        setAnalytics(getDemoAnalytics());
        return;
      }
      try {
        const [history, analyticsData] = await Promise.all([
          getInspectionHistory(),
          getAnalytics(),
        ]);
        setRows(
          history.map((item) => ({
            inspectionId: item.id,
            fileName: item.image_name,
            productCategory: item.category,
            prediction: item.defect,
            decision: item.result === 'PASS' ? 'Pass' : 'Reject',
          }))
        );
        setAnalytics(analyticsData);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      }
    }
    load();
  }, [role]);

  if (!role) return null;
  const isSupervisor = role === 'factory_supervisor';

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            {isSupervisor ? 'Admin · Plant Overview' : 'Quality Engineer Console'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            {isSupervisor ? 'Welcome back, Ragul' : 'Your Inspection Dashboard'}
          </h1>
          <p className="text-sm text-subtle mt-1">
            {isSupervisor
              ? 'Monitor production quality, review escalations, and jump to any tool.'
              : `Signed in as ${username || 'engineer'} — track your runs and launch inspections.`}
          </p>
        </div>
      </div>

      {isSupervisor ? (
        <SupervisorOverview />
      ) : (
        <EngineerOverview analytics={analytics} rows={rows} />
      )}
    </main>
  );
}
