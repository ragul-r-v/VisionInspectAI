import { useState } from 'react';
import SeverityBadge from './SeverityBadge';
import { getInspectionReport } from '../lib/api';

function ImageTile({ label, hint, src, onZoom }) {
  return (
    <div className="rounded-xl bg-obsidian border border-borderline p-3 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <p className="text-[11px] font-medium text-ink truncate">{label}</p>
        {src && (
          <button
            type="button"
            onClick={() => onZoom({ label, src })}
            className="text-[10px] font-mono text-cyan-bright hover:underline shrink-0"
          >
            Zoom
          </button>
        )}
      </div>
      <div
        onClick={() => src && onZoom({ label, src })}
        className={`relative w-full aspect-square rounded-lg bg-card overflow-hidden flex items-center justify-center ${
          src ? 'cursor-zoom-in' : ''
        }`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="w-full h-full object-contain" />
        ) : (
          <span className="text-[11px] font-mono text-muted text-center px-2">
            {hint || 'Awaiting run'}
          </span>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, color = 'text-ink' }) {
  return (
    <div className="rounded-xl bg-obsidian border border-borderline p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`text-lg font-semibold tabular-nums mt-1 capitalize ${color}`}>
        {value ?? '—'}
      </p>
    </div>
  );
}

export default function InspectionResult({ preview, result, isLoading }) {
  const [zoomed, setZoomed] = useState(null);
  const [downloading, setDownloading] = useState(false);

  async function handleDownloadPDF() {
    if (!result?.inspectionId) return;
    setDownloading(true);
    try {
      const blob = await getInspectionReport(result.inspectionId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `inspection-report-${result.inspectionId}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download inspection PDF:', error);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="vi-card p-5 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Inspection Result</h2>
          <p className="text-xs text-muted mt-0.5">
            Click any stage image to zoom in on fine surface details.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isLoading && (
            <span className="inline-flex items-center gap-2 text-xs font-mono text-cyan-bright">
              <span className="w-3.5 h-3.5 border-2 border-borderhi border-t-cyan-accent rounded-full animate-spin" />
              Analyzing…
            </span>
          )}
          {result?.inspectionId && (
            <button
              onClick={handleDownloadPDF}
              disabled={downloading}
              className="vi-btn-secondary text-xs px-3.5 py-2"
            >
              {downloading ? 'Generating…' : '↓ Download PDF Report'}
            </button>
          )}
        </div>
      </div>

      {/* Verdict banner */}
      {result && result.decision === 'Unsupported' ? (
        <div className="rounded-xl border border-amber-warn/45 bg-amber-warn/10 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-amber-warn">
              ⚠ Unsupported Image — Not One of the 15 Industrial Products
            </p>
            <span className="vi-badge border-amber-warn/40 text-amber-warn bg-obsidian font-mono text-[10px]">
              Out of Distribution
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink leading-relaxed">
            {result.recommendedAction ||
              'This photo does not match any of the 15 supported MVTec AD manufacturing categories.'}
          </p>
          {result.oodDiagnostics?.yolo_veto && (
            <p className="text-xs font-mono text-amber-warn/90">
              YOLOv8 detected everyday object: {result.oodDiagnostics.yolo_veto}
            </p>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              'bottle', 'cable', 'capsule', 'carpet', 'grid',
              'hazelnut', 'leather', 'metal_nut', 'pill', 'screw',
              'tile', 'toothbrush', 'transistor', 'wood', 'zipper',
            ].map((cat) => (
              <span
                key={cat}
                className="text-[11px] font-mono px-2 py-0.5 rounded bg-obsidian border border-borderline text-subtle capitalize"
              >
                {cat.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      ) : result ? (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            result.decision === 'Pass'
              ? 'border-emerald-ok/40 bg-emerald-ok/10'
              : 'border-coral-alert/40 bg-coral-alert/10'
          }`}
        >
          <div>
            <p
              className={`text-sm font-semibold ${
                result.decision === 'Pass' ? 'text-emerald-bright' : 'text-coral-bright'
              }`}
            >
              {result.decision === 'Pass' ? '✓ PASS — No significant anomaly detected' : '✕ REJECT — Defect detected on product surface'}
            </p>
            <p className="text-xs text-subtle mt-1">
              Category: <span className="font-mono text-ink capitalize">{result.productCategory}</span>
              {' · '}Predicted class: <span className="font-mono text-ink">{result.prediction}</span>
              {result.processingTime != null && (
                <> · {Number(result.processingTime).toFixed(0)} ms</>
              )}
            </p>
          </div>
          <SeverityBadge level={result.severityLevel} score={result.severityScore} />
        </div>
      ) : null}

      {/* 5-Stage Image Pipeline */}
      {(!result || result.decision !== 'Unsupported') && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          <ImageTile
            label="1. Original"
            src={result?.originalImage || preview}
            onZoom={setZoomed}
          />
          <ImageTile
            label="2. YOLO Crop"
            src={result?.croppedImage || preview}
            onZoom={setZoomed}
          />
          <ImageTile
            label="3. Reconstruction"
            src={result?.reconstructedImage}
            onZoom={setZoomed}
          />
          <ImageTile
            label="4. Anomaly Heatmap"
            src={result?.heatmapImage}
            onZoom={setZoomed}
          />
          <ImageTile
            label="5. Localization"
            src={result?.processedImage}
            onZoom={setZoomed}
          />
        </div>
      )}

      {/* Primary KPIs */}
      {(!result || result.decision !== 'Unsupported') && (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="Prediction" value={result?.prediction?.replaceAll('_', ' ')} />
        <div className="rounded-xl bg-obsidian border border-borderline p-4">
          <p className="text-xs text-muted">Confidence</p>
          <p className="text-lg font-semibold tabular-nums mt-1 text-ink">
            {result ? `${result.confidence}%` : '—'}
          </p>
          {result && (
            <div className="w-full h-1.5 rounded-full bg-borderline mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-cyan-accent"
                style={{ width: `${Math.min(result.confidence, 100)}%` }}
              />
            </div>
          )}
        </div>
        <MetricCard
          label="Anomaly Score"
          value={
            result?.anomalyScore != null
              ? `${Number(result.anomalyScore).toFixed(2)}`
              : '—'
          }
          color={result?.isAnomaly ? 'text-coral-bright' : 'text-emerald-bright'}
        />
        <MetricCard
          label="Decision Threshold"
          value={result?.threshold != null ? Number(result.threshold).toFixed(2) : '—'}
          color="text-cyan-bright"
        />
      </div>
      )}

      {result && result.decision !== 'Unsupported' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Recommended Action + YOLO */}
          <div className="space-y-4">
            {result.recommendedAction && (
              <div className="rounded-xl bg-obsidian border border-borderline p-4">
                <p className="text-xs font-mono uppercase tracking-wider text-cyan-bright mb-1.5">
                  Recommended Action
                </p>
                <p className="text-sm text-ink leading-relaxed">{result.recommendedAction}</p>
              </div>
            )}

            <div className="rounded-xl bg-obsidian border border-borderline p-4">
              <p className="text-xs font-mono uppercase tracking-wider text-muted mb-2">
                Object Detection (YOLOv8)
              </p>
              <p className="text-sm text-ink">{result.yoloStatus || 'Processed'}</p>
              {result.bbox && (
                <p className="text-xs font-mono text-muted mt-1">
                  Bounding box: [{result.bbox.join(', ')}]
                </p>
              )}
            </div>
          </div>

          {/* Class Probabilities */}
          {result.classProbabilities && Object.keys(result.classProbabilities).length > 0 && (
            <div className="rounded-xl bg-obsidian border border-borderline p-4 space-y-3">
              <p className="text-xs font-mono uppercase tracking-wider text-muted">
                Class Probabilities
              </p>
              {Object.entries(result.classProbabilities).map(([name, prob]) => (
                <div key={name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-ink capitalize">{name.replaceAll('_', ' ')}</span>
                    <span className="font-mono text-subtle tabular-nums">
                      {Number(prob).toFixed(2)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-borderline overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-accent"
                      style={{ width: `${Math.min(Number(prob), 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox Modal */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomed(null)}
        >
          <div
            className="vi-card max-w-3xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-ink">{zoomed.label}</p>
              <button
                onClick={() => setZoomed(null)}
                className="vi-btn-secondary text-xs px-3 py-1"
              >
                Close ✕
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomed.src}
              alt={zoomed.label}
              className="w-full max-h-[75vh] object-contain rounded-lg bg-obsidian"
            />
          </div>
        </div>
      )}
    </div>
  );
}
