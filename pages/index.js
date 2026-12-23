import Link from 'next/link';
import { useRouter } from 'next/router';
import ScrollReveal from '../components/ScrollReveal';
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

export default function Landing() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-obsidian text-ink font-body overflow-x-hidden">
      {/* Top sticky navigation bar */}
      <header className="sticky top-0 z-40 h-16 bg-obsidian/85 backdrop-blur-md border-b border-borderline px-4 sm:px-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm text-[#041016] bg-gradient-to-br from-cyan-accent to-emerald-ok shadow-glowCyan">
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

      {/* Hero Section */}
      <section className="relative bg-subtleGrid bg-grid border-b border-borderline">
        <div className="absolute inset-0 bg-radialGlow pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-8 py-20 sm:py-28 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-accent/30 bg-cyan-accent/10 px-3.5 py-1 text-xs font-medium text-cyan-bright mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-ok" />
            15 MVTec AD Categories · YOLOv8 + PaDiM + ResNet18
          </div>

          <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.08] max-w-4xl mx-auto">
            See every manufacturing defect{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-bright via-cyan-accent to-emerald-bright">
              before it leaves the line.
            </span>
          </h1>

          <p className="text-subtle mt-6 max-w-2xl mx-auto text-base sm:text-lg leading-relaxed">
            An end-to-end computer vision quality inspection platform built by{' '}
            <span className="text-ink font-medium">Ragul R V</span>. Detect anomalies,
            localize defects with heatmaps, score severity, and export audit-ready
            PDF reports in milliseconds.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => router.push('/login')}
              className="vi-btn-primary px-7 py-3 text-sm shadow-glowCyan w-full sm:w-auto"
            >
              Launch Inspection Console
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-4 h-4">
                <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <a
              href="#pipeline"
              className="vi-btn-secondary px-7 py-3 text-sm w-full sm:w-auto"
            >
              Explore 5-Stage Pipeline
            </a>
          </div>

          {/* Highlight metrics bar */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 max-w-4xl mx-auto">
            {[
              { label: 'MVTec Categories', value: '15 / 15', accent: 'text-ink' },
              { label: 'Avg AUROC', value: '99.3%', accent: 'text-emerald-bright' },
              { label: 'CPU Latency', value: '< 415 ms', accent: 'text-cyan-bright' },
              { label: 'Export Formats', value: 'PDF & CSV', accent: 'text-amber-warn' },
            ].map((m) => (
              <div key={m.label} className="vi-card p-4 text-left">
                <p className="text-xs text-muted">{m.label}</p>
                <p className={`text-xl sm:text-2xl font-semibold tabular-nums mt-1 ${m.accent}`}>
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick 3-step overview */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 border-b border-borderline">
        <div className="max-w-xl mb-10">
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-cyan-bright">
            Simple Workflow
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2">
            From raw image to quality decision in 3 steps
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {QUICK_STEPS.map((step) => (
            <div key={step.num} className="vi-card-hover p-6">
              <div className="w-8 h-8 rounded-lg bg-cyan-accent/15 border border-cyan-accent/30 text-cyan-bright font-mono text-sm font-semibold flex items-center justify-center mb-4">
                {step.num}
              </div>
              <h3 className="text-base font-semibold text-ink">{step.title}</h3>
              <p className="text-sm text-subtle mt-2 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5-Stage AI Pipeline */}
      <section id="pipeline" className="max-w-6xl mx-auto px-4 sm:px-8 py-20 space-y-12">
        <div className="max-w-2xl">
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-cyan-bright">
            AI Architecture
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2">
            Five-stage industrial inspection pipeline
          </h2>
          <p className="text-sm sm:text-base text-subtle mt-2">
            Every uploaded image moves through a deterministic sequence combining
            object localization, unsupervised anomaly detection, and severity scoring.
          </p>
        </div>

        <div className="space-y-6">
          {STAGES.map((stage, i) => {
            const { Visual } = stage;
            const reversed = i % 2 === 1;
            return (
              <ScrollReveal key={stage.step} delay={i * 40}>
                <div className="vi-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                  <div className={`md:col-span-7 ${reversed ? 'md:order-2' : ''}`}>
                    <span className="inline-flex items-center gap-2 text-xs font-mono text-cyan-bright bg-cyan-accent/10 border border-cyan-accent/25 px-2.5 py-1 rounded-full">
                      STAGE {stage.step}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-semibold text-ink mt-4">
                      {stage.title}
                    </h3>
                    <p className="text-sm sm:text-base text-subtle mt-3 leading-relaxed">
                      {stage.description}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-5">
                      {stage.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-xs font-mono px-2.5 py-1 rounded-md bg-elevated border border-borderline text-subtle"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className={`md:col-span-5 ${reversed ? 'md:order-1' : ''}`}>
                    <div className="rounded-xl bg-obsidian border border-borderline p-5 aspect-square max-w-[260px] mx-auto">
                      <Visual />
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Capabilities / Roles */}
      <section id="capabilities" className="border-t border-borderline bg-sidebar/50">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            <div className="vi-card p-6 sm:p-8">
              <span className="vi-badge border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10">
                Quality Engineer Mode
              </span>
              <h3 className="text-xl font-semibold mt-4">Fast single-part inspection</h3>
              <p className="text-sm text-subtle mt-2 leading-relaxed">
                Upload images with drag-and-drop, inspect heatmaps and YOLO crops
                side-by-side, and download individual PDF inspection reports.
              </p>
            </div>
            <div className="vi-card p-6 sm:p-8">
              <span className="vi-badge border-amber-warn/40 text-amber-warn bg-amber-warn/10">
                Admin · Supervisor Mode
              </span>
              <h3 className="text-xl font-semibold mt-4">Full plant control & user management</h3>
              <p className="text-sm text-subtle mt-2 leading-relaxed">
                Monitor defect rates across all categories, manage escalation queues
                with persisted decisions, manage team accounts, and update your own
                admin credentials inside Settings.
              </p>
            </div>
          </div>

          <div className="vi-card p-8 sm:p-12 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-radialGlow pointer-events-none" />
            <div className="relative">
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight">
                Ready to inspect your first product?
              </h2>
              <p className="text-subtle mt-3 max-w-lg mx-auto text-sm sm:text-base">
                Sign in to access the live inspection console, analytics dashboard,
                and admin controls.
              </p>
              <button
                onClick={() => router.push('/login')}
                className="vi-btn-primary mt-7 px-8 py-3 shadow-glowCyan"
              >
                Enter VisionInspect Console →
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-borderline px-4 sm:px-8 py-6 text-center text-xs text-muted">
        VisionInspect AI · Built & maintained by{' '}
        <span className="text-subtle font-medium">Ragul R V</span> · Industrial Computer Vision Platform
      </footer>
    </div>
  );
}
