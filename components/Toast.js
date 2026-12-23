import { useEffect } from 'react';

export default function Toast({ message, level = 'info', onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 4500);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const styles =
    level === 'critical'
      ? 'border-coral-alert/40 text-coral-bright bg-[#1A1014]/95'
      : level === 'warn'
      ? 'border-amber-warn/40 text-amber-warn bg-[#1B160D]/95'
      : 'border-emerald-ok/40 text-emerald-bright bg-[#0C1814]/95';

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-md animate-fade-in max-w-sm ${styles}`}
      role="alert"
    >
      <span className="flex-1">{message}</span>
      <button
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="opacity-70 hover:opacity-100 text-xs"
      >
        ✕
      </button>
    </div>
  );
}
