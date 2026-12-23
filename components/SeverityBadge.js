const LEVELS = {
  Critical: 'text-coral-bright border-coral-alert/40 bg-coral-alert/10',
  High: 'text-coral-bright border-coral-alert/30 bg-coral-alert/10',
  Medium: 'text-amber-warn border-amber-warn/40 bg-amber-warn/10',
  Low: 'text-emerald-bright border-emerald-ok/40 bg-emerald-ok/10',
};

export default function SeverityBadge({ level, score }) {
  const classes = LEVELS[level] || 'text-subtle border-borderhi bg-elevated';
  return (
    <span className={`vi-badge font-mono tabular-nums ${classes}`}>
      <span>{level || 'Unknown'}</span>
      {score !== undefined && score !== null && (
        <span className="opacity-75">· {Number(score).toFixed ? Number(score).toFixed(0) : score}</span>
      )}
    </span>
  );
}
