// Sleek Industrial Dark SVG visuals for the 5-stage AI inspection pipeline.

export function PreprocessingVisual() {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full">
      <rect x="28" y="28" width="184" height="184" rx="12" fill="#090B0F" stroke="#1F2633" strokeWidth="1.5" />
      {Array.from({ length: 5 }).map((_, i) => (
        <line key={`v${i}`} x1={28 + (i + 1) * 30.6} y1="28" x2={28 + (i + 1) * 30.6} y2="212" stroke="#1F2633" strokeWidth="1" />
      ))}
      {Array.from({ length: 5 }).map((_, i) => (
        <line key={`h${i}`} x1="28" y1={28 + (i + 1) * 30.6} x2="212" y2={28 + (i + 1) * 30.6} stroke="#1F2633" strokeWidth="1" />
      ))}
      <rect x="28" y="34" width="184" height="4" rx="2" fill="#06B6D4" className="scan-line" />
      <text x="120" y="228" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">224×224 · NORMALIZED</text>
    </svg>
  );
}

export function FeatureExtractionVisual() {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full">
      <circle cx="120" cy="116" r="72" fill="#090B0F" stroke="#1F2633" strokeWidth="1.5" strokeDasharray="6 4" />
      <circle cx="120" cy="116" r="46" fill="none" stroke="#2B3547" strokeWidth="1" />
      <polygon points="120,58 168,94 150,152 90,152 72,94" fill="rgba(6,182,212,0.08)" stroke="#06B6D4" strokeWidth="2" className="draw-in" />
      {[[120,58],[168,94],[150,152],[90,152],[72,94]].map(([x,y], i) => (
        <circle key={i} cx={x} cy={y} r="4.5" fill="#22D3EE" />
      ))}
      <text x="120" y="228" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">RESNET18 · L1–L3 (D=100)</text>
    </svg>
  );
}

export function DetectionVisual() {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full">
      <rect x="44" y="40" width="152" height="152" rx="12" fill="#090B0F" stroke="#1F2633" strokeWidth="1.5" />
      <rect x="92" y="88" width="60" height="48" rx="6" fill="rgba(239,68,68,0.12)" stroke="#EF4444" strokeWidth="2" className="draw-in" />
      <circle cx="122" cy="112" r="4" fill="#EF4444" className="pulse-dot" />
      <rect x="92" y="66" width="72" height="16" rx="4" fill="rgba(239,68,68,0.16)" />
      <text x="128" y="77" textAnchor="middle" fill="#F87171" fontSize="9.5" fontFamily="monospace">defect 0.94</text>
      <text x="120" y="228" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">PADIM + MAHALANOBIS</text>
    </svg>
  );
}

export function SeverityVisual() {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full">
      <circle cx="120" cy="114" r="76" fill="none" stroke="#1F2633" strokeWidth="14" />
      <circle
        cx="120" cy="114" r="76" fill="none" stroke="#F59E0B" strokeWidth="14"
        strokeDasharray="478" strokeDashoffset="478" strokeLinecap="round"
        transform="rotate(-90 120 114)" className="gauge-fill"
      />
      <text x="120" y="118" textAnchor="middle" fill="#F1F5F9" fontSize="34" fontFamily="monospace" fontWeight="600">84</text>
      <text x="120" y="138" textAnchor="middle" fill="#F59E0B" fontSize="10" fontFamily="monospace">HIGH SEVERITY</text>
      <text x="120" y="228" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">4-FACTOR SCORE (0–100)</text>
    </svg>
  );
}

export function DecisionVisual() {
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full">
      <rect x="52" y="48" width="136" height="136" rx="18" fill="rgba(16,185,129,0.08)" stroke="rgba(16,185,129,0.35)" strokeWidth="1.5" />
      <path
        d="M84 118 l24 24 l48 -52" fill="none" stroke="#10B981" strokeWidth="8"
        strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray="120" strokeDashoffset="120" className="check-draw"
      />
      <text x="120" y="228" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="monospace">PASS / REJECT · PDF READY</text>
    </svg>
  );
}
