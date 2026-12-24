import { useEffect, useState } from 'react';
import { getAnalyticsTrends, getRiskAssessment } from '../lib/api';
import { getDemoRisk, getDemoTrends, isDemoMode } from '../lib/demoData';

function MiniBarChart({ data, labelKey, valueKey, color = 'bg-cyan-accent', suffix = '' }) {
  if (!data || data.length === 0) {
    return <p className="text-sm text-muted py-4">No inspection data yet.</p>;
  }
  const max = Math.max(...data.map((d) => Number(d[valueKey]) || 0), 1);
  return (
    <div className="space-y-3">
      {data.map((item, i) => {
        const val = Number(item[valueKey]) || 0;
        return (
          <div key={i}>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-ink font-medium capitalize">
                {String(item[labelKey]).replaceAll('_', ' ')}
              </span>
              <span className="font-mono text-subtle tabular-nums">
                {val}
                {suffix}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-obsidian overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${color}`}
                style={{ width: `${(val / max) * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RiskBadge({ level }) {
  const styles = {
    'HIGH RISK': 'border-coral-alert/40 text-coral-bright bg-coral-alert/10',
    'MEDIUM RISK': 'border-amber-warn/40 text-amber-warn bg-amber-warn/10',
    'LOW RISK': 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10',
  };
  return (
    <span className={`vi-badge font-mono text-[10px] ${styles[level] || 'border-borderhi text-subtle'}`}>
      {level}
    </span>
  );
}

export default function Analytics() {
  const [trends, setTrends] = useState(null);
  const [risk, setRisk] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      setError('');
      try {
        if (isDemoMode()) {
          setTrends(getDemoTrends());
          setRisk(getDemoRisk());
          return;
        }
        const [t, r] = await Promise.all([getAnalyticsTrends(), getRiskAssessment()]);
        setTrends(t);
        setRisk(r);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  const severityData = trends?.summary?.severity_distribution
    ? Object.entries(trends.summary.severity_distribution).map(([name, count]) => ({ name, count }))
    : [];

  const categoryData = risk?.category_risk_levels
    ? Object.entries(risk.category_risk_levels).map(([name, data]) => ({
        name,
        defect_rate: data.defect_rate_pct,
        risk_level: data.risk_level,
        total: data.total_inspections,
        action: data.recommended_action,
      }))
    : [];

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
          Production Intelligence
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Analytics & Risk</h1>
        <p className="text-sm text-subtle mt-1">
          Severity breakdowns, category defect rates, and recommended line actions.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-coral-alert/40 bg-coral-alert/10 p-4 text-sm text-coral-bright">
          {error}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Inspections',
            value: isLoading ? '…' : trends?.summary?.total_inspections ?? 0,
            color: 'text-ink',
          },
          {
            label: 'Overall Pass Rate',
            value: isLoading ? '…' : `${trends?.summary?.pass_rate ?? 0}%`,
            color: 'text-emerald-bright',
          },
          {
            label: 'Overall Defect Rate',
            value: isLoading ? '…' : `${trends?.summary?.defect_rate ?? 0}%`,
            color: 'text-coral-bright',
          },
          {
            label: 'Categories Active',
            value: isLoading ? '…' : categoryData.length,
            color: 'text-cyan-bright',
          },
        ].map((k) => (
          <div key={k.label} className="vi-card p-5">
            <p className="text-xs text-muted">{k.label}</p>
            <p className={`text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 ${k.color}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="vi-card p-6">
          <h2 className="text-base font-semibold text-ink mb-4">Severity Distribution</h2>
          {isLoading ? (
            <div className="h-32 bg-elevated rounded-lg animate-pulse" />
          ) : (
            <MiniBarChart data={severityData} labelKey="name" valueKey="count" color="bg-coral-alert" />
          )}
        </div>
        <div className="vi-card p-6">
          <h2 className="text-base font-semibold text-ink mb-4">Defect Rate by Category</h2>
          {isLoading ? (
            <div className="h-32 bg-elevated rounded-lg animate-pulse" />
          ) : (
            <MiniBarChart
              data={categoryData}
              labelKey="name"
              valueKey="defect_rate"
              color="bg-amber-warn"
              suffix="%"
            />
          )}
        </div>
      </div>

      {/* Risk Table */}
      <div className="vi-card overflow-hidden">
        <div className="px-6 py-4 border-b border-borderline">
          <h2 className="text-base font-semibold text-ink">Category Risk Assessment</h2>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-muted font-mono animate-pulse">Loading risk matrix…</div>
        ) : categoryData.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-muted">
            No inspections yet — run an inspection to see live risk scores.
          </div>
        ) : (
          <div className="divide-y divide-borderline">
            {categoryData.map((cat) => (
              <div
                key={cat.name}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-elevated/40 transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-ink capitalize">
                    {cat.name.replaceAll('_', ' ')}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    {cat.total} inspection{cat.total !== 1 ? 's' : ''} · {cat.defect_rate}% defect rate · {cat.action}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-24 h-2 rounded-full bg-obsidian overflow-hidden hidden sm:block">
                    <div
                      className={`h-full rounded-full ${
                        cat.risk_level === 'HIGH RISK'
                          ? 'bg-coral-alert'
                          : cat.risk_level === 'MEDIUM RISK'
                          ? 'bg-amber-warn'
                          : 'bg-emerald-ok'
                      }`}
                      style={{ width: `${Math.min(100, cat.defect_rate)}%` }}
                    />
                  </div>
                  <RiskBadge level={cat.risk_level} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
