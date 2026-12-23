import { useEffect, useState } from 'react';
import Link from 'next/link';
import { downloadCSV } from '../lib/csv';
import {
  API_URL,
  getSupervisorHistoryPDF,
  reopenSupervisorWorkflow,
} from '../lib/api';

function Skeleton({ className = '' }) {
  return <div className={`bg-elevated rounded-lg animate-pulse ${className}`} />;
}

function PassRateAreaChart({ points }) {
  if (!points || points.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-muted">
        Run a few inspections to populate the pass rate trend.
      </div>
    );
  }

  const w = 520;
  const h = 160;
  const padX = 24;
  const padY = 18;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? w / 2 : padX + (i / (points.length - 1)) * plotW;
    const y = padY + (1 - Math.min(100, Math.max(0, p.passRate)) / 100) * plotH;
    return { x, y, val: p.passRate, label: `#${i + 1}` };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${h - padY} L ${coords[0].x} ${h - padY} Z`
      : '';

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 min-w-[300px]">
        <defs>
          <linearGradient id="viTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padY + (1 - tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="#1F2633"
                strokeDasharray="3 4"
              />
              <text x={2} y={y + 3} fill="#64748B" fontSize="9" fontFamily="monospace">
                {tick}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#viTrendGrad)" />}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#06B6D4"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="4" fill="#090B0F" stroke="#22D3EE" strokeWidth="2" />
            <title>{`${c.label}: ${c.val}% cumulative pass rate`}</title>
            <text
              x={c.x}
              y={h - 2}
              textAnchor="middle"
              fill="#64748B"
              fontSize="9"
              fontFamily="monospace"
            >
              {c.val}%
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function SupervisorOverview() {
  const [isLoading, setIsLoading] = useState(true);
  const [queue, setQueue] = useState([]);
  const [handled, setHandled] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [trend, setTrend] = useState([]);
  const [defects, setDefects] = useState([]);
  const [production, setProduction] = useState(null);
  const [risk, setRisk] = useState({});
  const [recentRows, setRecentRows] = useState([]);
  const [actionBusy, setActionBusy] = useState(null);

  async function loadData() {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('vi_token');
      if (!token) throw new Error('Authentication required');
      const authHeaders = { Authorization: `Bearer ${token}` };

      const [historyRes, workflowRes] = await Promise.all([
        fetch(`${API_URL}/history`, { headers: authHeaders }),
        fetch(`${API_URL}/supervisor/workflows`, { headers: authHeaders }),
      ]);

      if (!historyRes.ok) throw new Error('Failed to fetch inspection history');
      const historyData = await historyRes.json();
      const workflowData = workflowRes.ok ? await workflowRes.json() : [];

      setRecentRows(historyData.slice(0, 5));

      const totalInspections = historyData.length;
      const passedInspections = historyData.filter((i) => i.result === 'PASS').length;
      const passRate =
        totalInspections > 0
          ? Number(((passedInspections / totalInspections) * 100).toFixed(1))
          : 0;

      const severityDistribution = {};
      const categoryStats = {};
      historyData.forEach((item) => {
        const sev = item.severity_level || 'Unknown';
        severityDistribution[sev] = (severityDistribution[sev] || 0) + 1;
        const cat = item.category || 'unknown';
        if (!categoryStats[cat]) categoryStats[cat] = { total: 0, defects: 0 };
        categoryStats[cat].total += 1;
        if (item.result === 'REJECT') categoryStats[cat].defects += 1;
      });

      setProduction({
        total_units_inspected: totalInspections,
        yield_pass_rate_pct: passRate,
        rejected_count: totalInspections - passedInspections,
        severity_distribution: severityDistribution,
      });

      const supervisorRiskLevels = {};
      Object.entries(categoryStats).forEach(([cat, s]) => {
        const rate = s.total > 0 ? (s.defects / s.total) * 100 : 0;
        let riskLevel = 'LOW RISK';
        if (rate >= 30) riskLevel = 'HIGH RISK';
        else if (rate >= 10) riskLevel = 'MEDIUM RISK';
        supervisorRiskLevels[cat] = {
          risk_level: riskLevel,
          defect_rate_pct: Number(rate.toFixed(1)),
          total_inspections: s.total,
          defects: s.defects,
        };
      });
      setRisk({ category_risk_levels: supervisorRiskLevels });

      let passed = 0;
      const trendPts = [...historyData].reverse().map((item, idx) => {
        if (item.result === 'PASS') passed += 1;
        return { passRate: Number(((passed / (idx + 1)) * 100).toFixed(1)) };
      });
      setTrend(trendPts.slice(-10));

      setDefects(
        Object.entries(severityDistribution)
          .filter(([name]) => name !== 'Unknown')
          .map(([name, count]) => ({ name, count }))
      );

      const workflowMap = new Map();
      workflowData.forEach((wf) => workflowMap.set(wf.inspection_id, wf));

      const criticalItems = historyData.filter(
        (item) => item.severity_level === 'Critical' || item.severity_level === 'High'
      );

      setQueue(
        criticalItems
          .filter((item) => !workflowMap.has(item.id))
          .map((item) => ({
            id: item.id,
            product: item.category,
            defect: item.defect,
            severity: item.severity_score,
            severityLevel: item.severity_level,
            fileName: item.image_name,
          }))
      );

      setHandled(
        criticalItems
          .filter((item) => workflowMap.has(item.id))
          .map((item) => {
            const wf = workflowMap.get(item.id);
            return {
              id: item.id,
              product: item.category,
              defect: item.defect,
              severity: item.severity_score,
              severityLevel: item.severity_level,
              status: wf.status,
              actionBy: wf.action_by,
            };
          })
      );
    } catch (err) {
      console.error('Failed to load supervisor overview data:', err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const maxDefect = defects.length > 0 ? Math.max(...defects.map((d) => d.count)) : 1;

  async function handleDownloadPDF() {
    try {
      const blob = await getSupervisorHistoryPDF();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'all_inspection_history.pdf';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download supervisor PDF:', error);
    }
  }

  async function resolve(item, action) {
    setActionBusy(item.id);
    try {
      const endpoint =
        action === 'approve'
          ? `${API_URL}/supervisor/inspections/${item.id}/approve-rework`
          : `${API_URL}/supervisor/inspections/${item.id}/escalate`;
      const token = localStorage.getItem('vi_token');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to update workflow');
      await loadData();
    } catch (err) {
      console.error('Workflow action failed:', err);
    } finally {
      setActionBusy(null);
    }
  }

  async function handleReopen(id) {
    setActionBusy(id);
    try {
      await reopenSupervisorWorkflow(id);
      await loadData();
    } catch (err) {
      console.error('Reopen failed:', err);
    } finally {
      setActionBusy(null);
    }
  }

  function handleExport() {
    downloadCSV('escalation_queue.csv', queue, [
      { key: 'id', label: 'ID' },
      { key: 'product', label: 'Product' },
      { key: 'fileName', label: 'Image' },
      { key: 'defect', label: 'Defect' },
      { key: 'severityLevel', label: 'Severity Level' },
      { key: 'severity', label: 'Severity Score' },
    ]);
  }

  const kpis = [
    {
      label: 'Total Inspections',
      value: production?.total_units_inspected ?? 0,
      sub: `${production?.rejected_count ?? 0} flagged as defects`,
      color: 'text-ink',
    },
    {
      label: 'Pass Rate',
      value: `${production?.yield_pass_rate_pct ?? 0}%`,
      sub: 'Target threshold: 95%',
      color: 'text-emerald-bright',
    },
    {
      label: 'Critical Defects',
      value: production?.severity_distribution?.Critical ?? 0,
      sub: `${queue.length} awaiting review`,
      color: 'text-coral-bright',
    },
    {
      label: 'Active Categories',
      value: Object.keys(risk.category_risk_levels || {}).length,
      sub: 'of 15 MVTec AD trained',
      color: 'text-cyan-bright',
    },
  ];

  const severityBarColors = {
    Critical: 'bg-coral-alert',
    High: 'bg-coral-bright',
    Medium: 'bg-amber-warn',
    Low: 'bg-emerald-ok',
  };

  return (
    <div className="space-y-6">
      {/* Quick Actions Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { href: '/inspection', title: 'Run Inspection', desc: 'Upload a product image' },
          { href: '/analytics', title: 'Open Analytics', desc: 'Risk & defect trends' },
          { href: '/users', title: 'Manage Users', desc: 'Add or promote accounts' },
          { href: '/settings', title: 'Admin Settings', desc: 'Email & password' },
        ].map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="vi-card-hover p-4 flex items-center justify-between gap-3 group"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink group-hover:text-cyan-bright transition-colors truncate">
                {q.title}
              </p>
              <p className="text-xs text-muted truncate mt-0.5">{q.desc}</p>
            </div>
            <span className="text-muted group-hover:text-cyan-bright group-hover:translate-x-0.5 transition-all">
              →
            </span>
          </Link>
        ))}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="vi-card p-5">
            <p className="text-xs font-medium text-muted">{k.label}</p>
            {isLoading ? (
              <Skeleton className="h-8 w-20 mt-2" />
            ) : (
              <p className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 ${k.color}`}>
                {k.value}
              </p>
            )}
            <p className="text-[11px] text-muted mt-1.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Trend Chart + Severity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="vi-card p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Pass Rate Trend</h2>
              <p className="text-xs text-muted mt-0.5">Cumulative yield over recent runs</p>
            </div>
            <span className="vi-badge border-cyan-accent/30 text-cyan-bright bg-cyan-accent/10">
              Live DB
            </span>
          </div>
          {isLoading ? <Skeleton className="h-44 w-full" /> : <PassRateAreaChart points={trend} />}
        </div>

        <div className="vi-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-ink">Severity Mix</h2>
          <p className="text-xs text-muted mt-0.5 mb-5">Distribution across all inspections</p>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </div>
          ) : defects.length === 0 ? (
            <p className="text-sm text-muted py-6">No severity records yet.</p>
          ) : (
            <div className="space-y-4">
              {defects.map((d) => (
                <div key={d.name}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-ink font-medium">{d.name}</span>
                    <span className="font-mono text-subtle tabular-nums">{d.count}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-obsidian overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        severityBarColors[d.name] || 'bg-cyan-accent'
                      }`}
                      style={{ width: `${(d.count / maxDefect) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Production Line Health */}
      <div className="vi-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Production Line Health</h2>
            <p className="text-xs text-muted mt-0.5">Pass rate and risk status by category</p>
          </div>
          <Link href="/analytics" className="text-xs text-cyan-bright hover:underline">
            Full analytics →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : Object.keys(risk.category_risk_levels || {}).length === 0 ? (
          <p className="text-sm text-muted py-6">
            No categories inspected yet. Head to Run Inspection to scan a sample image.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(risk.category_risk_levels || {}).map(([name, line]) => {
              const passPct = Math.max(0, Math.min(100, 100 - line.defect_rate_pct));
              const isHigh = line.risk_level === 'HIGH RISK';
              const isMed = line.risk_level === 'MEDIUM RISK';
              return (
                <div
                  key={name}
                  className="rounded-xl bg-obsidian border border-borderline p-4"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-semibold text-ink capitalize">
                      {name.replaceAll('_', ' ')}
                    </span>
                    <span
                      className={`vi-badge text-[10px] font-mono ${
                        isHigh
                          ? 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
                          : isMed
                          ? 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
                          : 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                      }`}
                    >
                      {line.risk_level}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-borderline overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isHigh ? 'bg-coral-alert' : isMed ? 'bg-amber-warn' : 'bg-emerald-ok'
                      }`}
                      style={{ width: `${passPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-muted mt-2.5">
                    <span>{passPct.toFixed(1)}% pass</span>
                    <span>{line.total_inspections} runs</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Escalation Queue */}
      <div className="vi-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-borderline">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-semibold text-ink">Escalation Queue</h2>
            <div className="inline-flex rounded-lg bg-obsidian p-0.5 border border-borderline text-xs">
              <button
                onClick={() => setActiveTab('pending')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeTab === 'pending'
                    ? 'bg-elevated text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Pending ({queue.length})
              </button>
              <button
                onClick={() => setActiveTab('handled')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  activeTab === 'handled'
                    ? 'bg-elevated text-ink'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Resolved ({handled.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              disabled={!queue.length}
              className="vi-btn-secondary text-xs px-3 py-1.5"
            >
              Export CSV
            </button>
            <button onClick={handleDownloadPDF} className="vi-btn-secondary text-xs px-3 py-1.5">
              Download PDF
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : activeTab === 'pending' ? (
          queue.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted">
              No pending High or Critical escalations — all clear.
            </div>
          ) : (
            <div className="divide-y divide-borderline">
              {queue.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4 hover:bg-elevated/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-ink capitalize">
                      {item.product?.replaceAll('_', ' ')}
                      <span className="text-muted font-normal"> · {item.fileName}</span>
                    </p>
                    <p className="text-xs font-mono text-coral-bright mt-1">
                      {item.defect} — {item.severityLevel} · score {item.severity}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={actionBusy === item.id}
                      onClick={() => resolve(item, 'approve')}
                      className="rounded-lg border border-emerald-ok/40 bg-emerald-ok/10 text-emerald-bright text-xs font-medium px-3 py-1.5 hover:bg-emerald-ok/20 transition-colors disabled:opacity-40"
                    >
                      Approve Rework
                    </button>
                    <button
                      disabled={actionBusy === item.id}
                      onClick={() => resolve(item, 'escalate')}
                      className="rounded-lg border border-coral-alert/40 bg-coral-alert/10 text-coral-bright text-xs font-medium px-3 py-1.5 hover:bg-coral-alert/20 transition-colors disabled:opacity-40"
                    >
                      Escalate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : handled.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-muted">
            No resolved workflow actions yet.
          </div>
        ) : (
          <div className="divide-y divide-borderline">
            {handled.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 sm:px-6 py-4"
              >
                <div>
                  <p className="text-sm font-medium text-ink capitalize">
                    {item.product?.replaceAll('_', ' ')} · #{item.id}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {item.defect} · actioned by <span className="font-mono">{item.actionBy}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`vi-badge font-mono text-[10px] ${
                      item.status === 'REWORK_APPROVED'
                        ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                        : 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
                    }`}
                  >
                    {item.status === 'REWORK_APPROVED' ? 'Rework Approved' : 'Escalated'}
                  </span>
                  <button
                    disabled={actionBusy === item.id}
                    onClick={() => handleReopen(item.id)}
                    className="text-xs text-muted hover:text-ink underline"
                  >
                    Reopen
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Inspections Preview */}
      {!isLoading && recentRows.length > 0 && (
        <div className="vi-card overflow-hidden">
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-borderline">
            <h2 className="text-base font-semibold text-ink">Latest Inspections</h2>
            <Link href="/reports" className="text-xs text-cyan-bright hover:underline">
              View all reports →
            </Link>
          </div>
          <div className="divide-y divide-borderline">
            {recentRows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-4 px-5 sm:px-6 py-3 text-sm"
              >
                <span className="text-ink truncate max-w-[200px]" title={row.image_name}>
                  {row.image_name}
                </span>
                <span className="text-xs font-mono text-subtle capitalize hidden sm:inline">
                  {row.category?.replaceAll('_', ' ')}
                </span>
                <span className="text-xs font-mono text-muted capitalize hidden md:inline">
                  {row.defect}
                </span>
                <span
                  className={`vi-badge font-mono text-[10px] ${
                    row.result === 'PASS'
                      ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                      : 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
                  }`}
                >
                  {row.result === 'PASS' ? 'Pass' : 'Reject'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
