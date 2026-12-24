import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import UploadPanel from '../components/UploadPanel';
import InspectionResult from '../components/InspectionResult';
import Toast from '../components/Toast';
import { runInspection } from '../lib/api';
import { getDemoSamples, isDemoMode } from '../lib/demoData';

const DEMO_SAMPLES = getDemoSamples();

export default function Inspection() {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('auto');
  const [enableYolo, setEnableYolo] = useState(true);
  const [latestResult, setLatestResult] = useState(null);
  const [activeDemoId, setActiveDemoId] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const inDemo = isDemoMode() || router.query.demo === '1';
    setDemoMode(inDemo);
    if (router.query.demo === '1' && DEMO_SAMPLES.length > 0 && !activeDemoId && !file) {
      loadDemoSample(DEMO_SAMPLES[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.query.demo]);

  function loadDemoSample(sample) {
    setFile(null);
    setActiveDemoId(sample.id);
    setFileName(sample.fileName);
    setPreview(sample.originalImage);
    setSelectedCategory(sample.productCategory);
    setLatestResult(null);
    setIsLoading(true);

    // Brief transition so the pipeline feels alive while remaining instant
    setTimeout(() => {
      setLatestResult(sample);
      setIsLoading(false);
      setToast({
        message:
          sample.decision === 'Pass'
            ? `Demo loaded: ${sample.title} — PASS (score ${sample.anomalyScore.toFixed(2)} < ${sample.threshold.toFixed(2)})`
            : `Demo loaded: ${sample.title} — REJECT (${sample.prediction}, severity ${sample.severityScore})`,
        level: sample.decision === 'Pass' ? 'ok' : 'critical',
      });
    }, 320);
  }

  function handleFileChange(selectedFile, previewUrl) {
    setActiveDemoId(null);
    setFile(selectedFile);
    setFileName(selectedFile.name);
    setPreview(previewUrl);
    setLatestResult(null);
  }

  async function handleRun() {
    if (!file) return;
    setIsLoading(true);
    try {
      const result = await runInspection(file, selectedCategory, enableYolo);
      setLatestResult(result);
      if (result.isOod || result.decision === 'Unsupported') {
        setToast({
          message: 'Unsupported image — please upload one of the 15 MVTec AD product categories.',
          level: 'warn',
        });
      } else if (result.severityLevel === 'Critical' || result.severityLevel === 'High') {
        setToast({
          message: `${result.severityLevel} defect detected — ${result.prediction} (score ${result.severityScore})`,
          level: 'critical',
        });
      } else if (result.decision === 'Pass') {
        setToast({
          message: `Passed — ${result.productCategory} looks healthy`,
          level: 'ok',
        });
      } else {
        setToast({
          message: `Defect flagged — ${result.prediction}`,
          level: 'warn',
        });
      }
    } catch (err) {
      console.error('Inspection failed:', err);
      setToast({
        message: demoMode
          ? 'Live uploads need the FastAPI backend. Click any of the 4 demo samples above to explore real results!'
          : err.message || 'Inspection failed — verify backend is running.',
        level: 'warn',
      });
    } finally {
      setIsLoading(false);
    }
  }

  const currentStep = latestResult ? 3 : file || activeDemoId ? 2 : 1;

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto space-y-6">
      {/* Header + Try Live Demo button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            Inspection Console
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Analyze a Product Image
          </h1>
          <p className="text-sm text-subtle mt-1">
            Upload your own photo, or click <span className="font-medium text-ink">Try Live Demo</span> to inspect real pre-computed model outputs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadDemoSample(DEMO_SAMPLES[0])}
            className="vi-btn-secondary text-xs px-3.5 py-2 border-emerald-ok/40 text-emerald-bright hover:bg-emerald-ok/10"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
              <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" stroke="none" />
            </svg>
            Try Live Demo
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs font-mono">
            {[
              { n: 1, label: 'Category' },
              { n: 2, label: 'Upload' },
              { n: 3, label: 'Result' },
            ].map((s, idx) => (
              <div key={s.n} className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    currentStep >= s.n
                      ? 'border-cyan-accent/40 bg-cyan-accent/15 text-cyan-bright'
                      : 'border-borderline bg-card text-muted'
                  }`}
                >
                  {s.n}. {s.label}
                </span>
                {idx < 2 && <span className="text-muted">›</span>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Instant Pre-Computed Demo Samples Gallery */}
      <div className="vi-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              Instant Demo Samples
              <span className="vi-badge border-emerald-ok/35 text-emerald-bright bg-emerald-ok/10 font-mono text-[10px]">
                Works Offline / Vercel
              </span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Pre-computed directly from VisionInspect AI&apos;s trained PaDiM &amp; defect subtype models — no backend required.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DEMO_SAMPLES.map((sample) => {
            const isSelected = activeDemoId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => loadDemoSample(sample)}
                className={`text-left rounded-xl border p-3 flex items-center gap-3 transition-all ${
                  isSelected
                    ? 'border-emerald-ok bg-emerald-ok/10 shadow-sm'
                    : 'border-borderline bg-obsidian/60 hover:border-borderhi hover:bg-elevated'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sample.originalImage}
                  alt={sample.title}
                  className="w-12 h-12 rounded-lg object-cover border border-borderline shrink-0 bg-card"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink truncate">{sample.title}</p>
                  <p className="text-[11px] font-mono text-muted capitalize truncate mt-0.5">
                    {sample.productCategory.replace('_', ' ')} · {sample.prediction.replace('_', ' ')}
                  </p>
                  <span
                    className={`inline-block mt-1 text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      sample.decision === 'Pass'
                        ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                        : 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
                    }`}
                  >
                    {sample.decision === 'Pass' ? 'PASS' : `REJECT · ${sample.severityScore}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Upload Panel */}
      <UploadPanel
        onFileChange={handleFileChange}
        onRun={handleRun}
        onCategoryChange={setSelectedCategory}
        selectedCategory={selectedCategory}
        enableYolo={enableYolo}
        onToggleYolo={setEnableYolo}
        isLoading={isLoading}
        hasFile={!!file}
        preview={file ? preview : null}
        fileName={file ? fileName : ''}
      />

      <InspectionResult
        preview={preview}
        result={latestResult}
        isLoading={isLoading}
      />

      {toast && (
        <Toast
          message={toast.message}
          level={toast.level}
          onDismiss={() => setToast(null)}
        />
      )}
    </main>
  );
}
