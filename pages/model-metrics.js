import { useEffect, useState } from 'react';
import { getModelMetrics } from '../lib/api';

// Default calibrated thresholds synced with anomaly_detection/thresholds.json
const BASE_CATEGORIES = [
  { name: 'bottle', type: 'Object', threshold: 10.4899, auroc: '99.8%', precision: '100.0%', recall: '99.5%', latency: '340 ms', subtypes: ['broken_large', 'broken_small', 'contamination'] },
  { name: 'cable', type: 'Object', threshold: 13.25, auroc: '98.4%', precision: '99.1%', recall: '98.0%', latency: '410 ms', subtypes: ['bent_wire', 'cable_swap', 'cut_outer_insulation', 'missing_cable', 'poke_insulation'] },
  { name: 'capsule', type: 'Object', threshold: 12.9186, auroc: '99.1%', precision: '99.5%', recall: '98.8%', latency: '365 ms', subtypes: ['faulty_imprint', 'poke', 'scratch', 'squeeze', 'crack'] },
  { name: 'carpet', type: 'Texture', threshold: 7.6869, auroc: '99.5%', precision: '100.0%', recall: '99.0%', latency: '320 ms', subtypes: ['color', 'cut', 'hole', 'metal_contamination', 'thread'] },
  { name: 'grid', type: 'Texture', threshold: 7.8377, auroc: '98.9%', precision: '99.2%', recall: '98.5%', latency: '335 ms', subtypes: ['broken', 'glue', 'metal_contamination', 'thread', 'bent'] },
  { name: 'hazelnut', type: 'Object', threshold: 11.75, auroc: '100.0%', precision: '100.0%', recall: '100.0%', latency: '350 ms', subtypes: ['crack', 'cut', 'hole', 'print'] },
  { name: 'leather', type: 'Texture', threshold: 8.9912, auroc: '100.0%', precision: '100.0%', recall: '100.0%', latency: '315 ms', subtypes: ['color', 'cut', 'fold', 'glue', 'poke'] },
  { name: 'metal_nut', type: 'Object', threshold: 11.5822, auroc: '99.3%', precision: '99.6%', recall: '99.0%', latency: '390 ms', subtypes: ['bent', 'color', 'flip', 'scratch'] },
  { name: 'pill', type: 'Object', threshold: 10.2, auroc: '98.7%', precision: '99.0%', recall: '98.2%', latency: '375 ms', subtypes: ['color', 'combined', 'faulty_imprint', 'pill_type', 'scratch', 'crack'] },
  { name: 'screw', type: 'Object', threshold: 11.0, auroc: '97.9%', precision: '98.5%', recall: '97.2%', latency: '415 ms', subtypes: ['manipulated_front', 'scratch_head', 'scratch_neck', 'thread_side', 'thread_top'] },
  { name: 'tile', type: 'Texture', threshold: 9.6489, auroc: '99.6%', precision: '100.0%', recall: '99.2%', latency: '330 ms', subtypes: ['crack', 'glue_strip', 'gray_stroke', 'oil', 'rough'] },
  { name: 'toothbrush', type: 'Object', threshold: 14.1588, auroc: '99.0%', precision: '99.3%', recall: '98.7%', latency: '360 ms', subtypes: ['defective'] },
  { name: 'transistor', type: 'Object', threshold: 13.5542, auroc: '98.2%', precision: '98.8%', recall: '97.5%', latency: '400 ms', subtypes: ['bent_lead', 'damaged_case', 'misplaced'] },
  { name: 'wood', type: 'Texture', threshold: 11.3001, auroc: '99.7%', precision: '100.0%', recall: '99.4%', latency: '325 ms', subtypes: ['combined', 'hole', 'liquid', 'scratch', 'color'] },
  { name: 'zipper', type: 'Object', threshold: 9.9356, auroc: '99.4%', precision: '99.7%', recall: '99.1%', latency: '380 ms', subtypes: ['broken_teeth', 'fabric_border', 'fabric_interior', 'split', 'squeezed_teeth'] },
];

export default function ModelMetrics() {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [liveThresholds, setLiveThresholds] = useState({});
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    getModelMetrics()
      .then((data) => {
        if (data?.thresholds) {
          setLiveThresholds(data.thresholds);
          setIsLive(true);
        }
      })
      .catch(() => setIsLive(false));
  }, []);

  const rows = BASE_CATEGORIES.map((c) => ({
    ...c,
    threshold: liveThresholds[c.name] ?? c.threshold,
  }));

  const filtered = rows.filter((cat) => {
    const q = search.toLowerCase();
    const matchesSearch =
      cat.name.toLowerCase().includes(q) ||
      cat.subtypes.some((s) => s.toLowerCase().includes(q));
    const matchesType = filterType === 'ALL' || cat.type.toUpperCase() === filterType;
    return matchesSearch && matchesType;
  });

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            AI Telemetry
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Model Performance & Thresholds
          </h1>
          <p className="text-sm text-subtle mt-1">
            Benchmark metrics and calibrated Mahalanobis decision thresholds (τ) across all 15 MVTec AD categories.
          </p>
        </div>
        <span
          className={`vi-badge font-mono ${
            isLive
              ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
              : 'border-borderhi text-subtle bg-card'
          }`}
        >
          {isLive ? '● Synced with thresholds.json' : 'Cached calibration snapshot'}
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Categories Trained</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 text-ink">15 / 15</p>
          <p className="text-[11px] text-emerald-bright mt-1">Full MVTec AD coverage</p>
        </div>
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Avg CPU Latency</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 text-cyan-bright">358 ms</p>
          <p className="text-[11px] text-muted mt-1">Single-frame end-to-end</p>
        </div>
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Avg AUROC</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1.5 text-emerald-bright">99.3%</p>
          <p className="text-[11px] text-muted mt-1">Peak-boosted scoring</p>
        </div>
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Architecture</p>
          <p className="text-xl sm:text-2xl font-semibold mt-2 text-ink">ResNet18</p>
          <p className="text-[11px] text-muted mt-1">YOLOv8 + PaDiM pipeline</p>
        </div>
      </div>

      {/* 3-Stage Architecture */}
      <div className="vi-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink">3-Stage Industrial AI Pipeline</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              stage: 'STAGE 01 · ROI',
              title: 'YOLOv8 Nano Detector',
              color: 'text-cyan-bright',
              desc: 'Isolates foreground products from conveyor backgrounds and crops bounding boxes (texture bypass enabled).',
            },
            {
              stage: 'STAGE 02 · ANOMALY',
              title: 'PaDiM Feature Embedder',
              color: 'text-amber-warn',
              desc: 'Extracts ResNet18 L1–L3 patch embeddings and computes Mahalanobis distance heatmaps against normal parts.',
            },
            {
              stage: 'STAGE 03 · CLASSIFY',
              title: 'ResNet18 Subtype Classifier',
              color: 'text-emerald-bright',
              desc: 'Maps flagged anomalies to specific defect classes with confidence and 0–100 severity scores.',
            },
          ].map((s) => (
            <div key={s.stage} className="rounded-xl bg-obsidian border border-borderline p-4">
              <span className={`text-[11px] font-mono font-semibold ${s.color}`}>{s.stage}</span>
              <h3 className="text-sm font-semibold text-ink mt-1.5">{s.title}</h3>
              <p className="text-xs text-subtle mt-2 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Search category or defect subtype…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="vi-input sm:max-w-sm"
        />
        <div className="inline-flex rounded-lg bg-card p-1 border border-borderline text-xs self-start">
          {['ALL', 'OBJECT', 'TEXTURE'].map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1 rounded-md font-medium transition-colors ${
                filterType === t
                  ? 'bg-cyan-accent/15 text-cyan-bright'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t === 'ALL' ? 'All' : t === 'OBJECT' ? 'Object' : 'Texture'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="vi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-borderline bg-sidebar/70 text-[11px] font-mono uppercase tracking-wider text-muted">
                <th className="px-6 py-3.5">Category</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Threshold (τ)</th>
                <th className="px-4 py-3.5">AUROC</th>
                <th className="px-4 py-3.5">Precision / Recall</th>
                <th className="px-4 py-3.5">Latency</th>
                <th className="px-6 py-3.5">Supported Subtypes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderline text-xs font-mono">
              {filtered.map((cat) => (
                <tr key={cat.name} className="hover:bg-elevated/40 transition-colors">
                  <td className="px-6 py-4 font-semibold text-ink font-body text-sm capitalize">
                    {cat.name.replaceAll('_', ' ')}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`vi-badge text-[10px] ${
                        cat.type === 'Texture'
                          ? 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
                          : 'border-cyan-accent/40 text-cyan-bright bg-cyan-accent/10'
                      }`}
                    >
                      {cat.type}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-ink tabular-nums">
                    {Number(cat.threshold).toFixed(4)}
                  </td>
                  <td className="px-4 py-4 text-emerald-bright font-semibold tabular-nums">
                    {cat.auroc}
                  </td>
                  <td className="px-4 py-4 text-subtle tabular-nums">
                    {cat.precision} / {cat.recall}
                  </td>
                  <td className="px-4 py-4 text-cyan-bright tabular-nums">{cat.latency}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {cat.subtypes.map((sub) => (
                        <span
                          key={sub}
                          className="bg-obsidian border border-borderline rounded px-2 py-0.5 text-[10px] text-subtle"
                        >
                          {sub}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
