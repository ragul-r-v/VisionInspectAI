export default function DefectBreakdown({ rows }) {
  const counts = rows.reduce((acc, row) => {
    const prediction = row.prediction || 'Unknown';
    acc[prediction] = (acc[prediction] || 0) + 1;
    return acc;
  }, {});
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const max = entries.length ? entries[0][1] : 1;

  return (
    <div className="vi-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-ink">Defect Breakdown</h2>
        <span className="text-xs font-mono text-muted">{rows.length} total</span>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-muted py-4">
          No inspections logged yet. Run your first check to see defect patterns here.
        </p>
      ) : (
        <div className="space-y-3">
          {entries.map(([name, count]) => {
            const isGood = name.toLowerCase() === 'good' || name.toLowerCase() === 'normal';
            return (
              <div key={name}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-ink font-medium capitalize">
                    {name.replaceAll('_', ' ')}
                  </span>
                  <span className="font-mono text-subtle tabular-nums">{count}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-obsidian overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isGood ? 'bg-emerald-ok' : 'bg-cyan-accent'
                    }`}
                    style={{ width: `${(count / max) * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
