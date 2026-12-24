import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  PreprocessingVisual,
  FeatureExtractionVisual,
  DetectionVisual,
  SeverityVisual,
  DecisionVisual,
} from '../components/StageVisuals';

const STAGES = [
  {
    step: '01',
    title: 'Image Preprocessing & ROI',
    description:
      'Every product image is validated for blur and lighting, normalized to 224×224 RGB, and isolated with YOLOv8 Nano bounding-box cropping so background noise never hurts accuracy.',
    tags: ['Blur Check', 'YOLOv8 ROI', 'Normalization'],
    Visual: PreprocessingVisual,
  },
  {
    step: '02',
    title: 'Deep Feature Extraction',
    description:
      'Multi-scale embeddings are extracted from ResNet18 layers 1–3 and subsampled into compact 100-D patch vectors capturing texture, edges, and fine structural patterns.',
    tags: ['ResNet18', 'Multi-Scale', 'Patch Vectors'],
    Visual: FeatureExtractionVisual,
  },
  {
    step: '03',
    title: 'Anomaly Detection & Heatmaps',
    description:
      'Unsupervised PaDiM scores each pixel with Mahalanobis distance against normal training distributions — generating an instant JET heatmap overlaid directly on the defect.',
    tags: ['PaDiM', 'Mahalanobis', 'Heatmap'],
    Visual: DetectionVisual,
  },
  {
    step: '04',
    title: 'Classification & Severity Score',
    description:
      'Flagged defects are classified into granular subtypes (crack, scratch, hole, contamination) and assigned a 0–100 severity score combining size, location, type, and confidence.',
    tags: ['Subtype AI', '0–100 Severity', 'Confidence'],
    Visual: SeverityVisual,
  },
  {
    step: '05',
    title: 'Quality Decision & Audit Trail',
    description:
      'Outputs a clear Pass or Reject verdict, recommended corrective action, persisted escalation workflows for admins, and one-click downloadable PDF inspection reports.',
    tags: ['Pass / Reject', 'Escalations', 'PDF Report'],
    Visual: DecisionVisual,
  },
];

const QUICK_STEPS = [
  {
    num: '1',
    title: 'Upload a Product Photo',
    desc: 'Pick one of 15 MVTec AD categories or choose Auto-Detect, then drop any image.',
  },
  {
    num: '2',
    title: 'Inspect the AI Breakdown',
    desc: 'View original image, YOLO crop, anomaly heatmap, severity score, and confidence.',
  },
  {
    num: '3',
    title: 'Export & Track Quality',
    desc: 'Download PDF/CSV reports, monitor line health, and resolve escalations from one console.',
  },
];

const METRICS = [
  { label: 'MVTec Categories', value: '15 / 15' },
  { label: 'Avg AUROC', value: '99.3%' },
  { label: 'CPU Latency', value: '< 415 ms' },
  { label: 'Export Formats', value: 'PDF & CSV' },
];

export default function Landing() {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const stage = STAGES[active];
  const Visual = stage.Visual;

  return (
    <div className="min-h-screen bg-obsidian text-ink font-body overflow-x-hidden">
      <header className="sticky top-0 z-40 h-16 bg-white/85 backdrop-blur-md border-b border-borderline px-4 sm:px-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm text-white bg-ink">
            V
          </div>
          <div className="leading-none">
            <span className="text-sm font-semibold tracking-tight text-ink block">
              VisionInspect AI
            </span>
            <span className="text-[11px] text-muted mt-0.5 block">
              by Ragul R V
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-subtle">
          <a href="#how-it-works" className="hover:text-ink transition-colors">
            How it works
          </a>
          <a href="#pipeline" className="hover:text-ink transition-colors">
            AI Pipeline
          </a>
          <a href="#capabilities" className="hover:text-ink transition-colors">
            Capabilities
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link href="/login" className="vi-btn-secondary text-xs px-3.5 py-2">
            Sign In
          </Link>
          <button
            onClick={() => router.push('/login')}
            className="vi-btn-primary text-xs px-3.5 py-2"
          >
            Open Console
          </button>
        </div>
      </header>

      <section className="relative border-b border-borderline overflow-hidden">
        <div className="absolute inset-0 bg-radialGlow pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-8 pt-16 sm:pt-24 pb-14 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-accent/25 bg-white px-3.5 py-1 text-xs font-medium text-cyan-bright mb-6 shadow-panel">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-ok" />
              15 MVTec AD Categories · YOLOv8 + PaDiM + ResNet18
            </div>

            <h1 className="font-display font-semibold text-4xl sm:text-6xl tracking-tight leading-[1.05] max-w-4xl mx-auto text-ink">
              See every manufacturing defect before it leaves the line.
            </h1>

            <p className="text-subtle mt-6 max-w-2xl mx-auto text-base sm:text-lg leading-relaxed">
              An end-to-end computer vision quality inspection platform built by{' '}
              <span className="text-ink font-medium">Ragul R V</span>. Detect anomalies,
              localize defects with heatmaps, score severity, and export audit-ready
              PDF reports.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => router.push('/login')}
                className="vi-btn-primary px-7 py-3 text-sm w-full sm:w-auto"
              >
                Launch Inspection Console
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-4 h-4">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              <a href="#pipeline" className="vi-btn-secondary px-7 py-3 text-sm w-full sm:w-auto">
                Explore 5-Stage Pipeline
              </a>
            </div>
          </motion.div>

          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
            {METRICS.map((m) => (
              <div key={m.label} className="rounded-2xl bg-white border border-borderline px-4 py-4 text-left shadow-panel">
                <p className="text-xs text-muted">{m.label}</p>
                <p className="text-xl sm:text-2xl font-semibold tabular-nums mt-1 text-ink">
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pipeline" className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-cyan-bright">
            AI Architecture
          </p>
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight mt-2">
            Walk the five-stage inspection pipeline
          </h2>
          <p className="text-sm sm:text-base text-subtle mt-3">
            Select a stage. Every uploaded image follows this sequence: object localization,
            unsupervised anomaly detection, severity scoring, then a Pass or Reject with a PDF report.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
            {STAGES.map((item, i) => {
              const selected = i === active;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActive(i)}
                  className={`text-left shrink-0 min-w-[220px] lg:min-w-0 rounded-2xl border px-4 py-3.5 transition-all ${
                    selected
                      ? 'bg-white border-ink shadow-panel'
                      : 'bg-transparent border-transparent hover:bg-white hover:border-borderline'
                  }`}
                >
                  <span className={`text-[11px] font-mono ${selected ? 'text-cyan-bright' : 'text-muted'}`}>
                    STAGE {item.step}
                  </span>
                  <p className="text-sm font-semibold text-ink mt-1">{item.title}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-white border border-borderline shadow-panel p-6 sm:p-8 min-h-[420px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={stage.step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center h-full"
              >
                <div>
                  <span className="inline-flex text-xs font-mono text-cyan-bright bg-cyan-accent/10 px-2.5 py-1 rounded-full">
                    STAGE {stage.step}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-tight mt-4">
                    {stage.title}
                  </h3>
                  <p className="text-sm text-subtle mt-3 leading-relaxed">
                    {stage.description}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-5">
                    {stage.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-xs font-mono px-2.5 py-1 rounded-full bg-elevated text-subtle"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl bg-obsidian border border-borderline p-4 aspect-square max-w-[280px] w-full mx-auto">
                  <Visual />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-borderline">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-20">
          <div className="max-w-xl mb-10">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-cyan-bright">
              Simple Workflow
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-2">
              From raw image to quality decision in 3 steps
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {QUICK_STEPS.map((step) => (
              <div key={step.num} className="rounded-2xl bg-white border border-borderline p-6 shadow-panel">
                <div className="w-8 h-8 rounded-full bg-ink text-white text-sm font-semibold flex items-center justify-center mb-4">
                  {step.num}
                </div>
                <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                <p className="text-sm text-subtle mt-2 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="capabilities" className="border-t border-borderline">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="rounded-2xl bg-white border border-borderline p-6 sm:p-8 shadow-panel">
              <span className="vi-badge border-emerald-ok/30 text-emerald-bright bg-emerald-ok/10">
                Quality Engineer Mode
              </span>
              <h3 className="text-xl font-semibold mt-4">Fast single-part inspection</h3>
              <p className="text-sm text-subtle mt-2 leading-relaxed">
                Upload images with drag-and-drop, inspect heatmaps and YOLO crops
                side-by-side, and download individual PDF inspection reports.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-borderline p-6 sm:p-8 shadow-panel">
              <span className="vi-badge border-amber-warn/30 text-amber-warn bg-amber-warn/10">
                Admin · Supervisor Mode
              </span>
              <h3 className="text-xl font-semibold mt-4">Full plant control and user management</h3>
              <p className="text-sm text-subtle mt-2 leading-relaxed">
                Monitor defect rates across all categories, manage escalation queues
                with persisted decisions, manage team accounts, and update your own
                admin credentials inside Settings.
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-ink text-white p-8 sm:p-12 text-center">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight">
              Ready to inspect your first product?
            </h2>
            <p className="text-white/70 mt-3 max-w-lg mx-auto text-sm sm:text-base">
              Sign in to access the live inspection console, analytics dashboard,
              and admin controls.
            </p>
            <button
              onClick={() => router.push('/login')}
              className="mt-7 inline-flex items-center justify-center rounded-full bg-white text-ink font-semibold text-sm px-8 py-3 hover:bg-elevated transition-colors"
            >
              Enter VisionInspect Console
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-borderline px-4 sm:px-8 py-6 text-center text-xs text-muted">
        VisionInspect AI · Built and maintained by{' '}
        <span className="text-subtle font-medium">Ragul R V</span> · Industrial Computer Vision Platform
      </footer>
    </div>
  );
}
