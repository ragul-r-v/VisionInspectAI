import { useRef, useState } from 'react';

const CATEGORIES = [
  { label: 'Auto-Detect Product (AI)', value: 'auto' },
  { label: 'Bottle', value: 'bottle' },
  { label: 'Cable', value: 'cable' },
  { label: 'Capsule', value: 'capsule' },
  { label: 'Carpet', value: 'carpet' },
  { label: 'Grid', value: 'grid' },
  { label: 'Hazelnut', value: 'hazelnut' },
  { label: 'Leather', value: 'leather' },
  { label: 'Metal Nut', value: 'metal_nut' },
  { label: 'Pill', value: 'pill' },
  { label: 'Screw', value: 'screw' },
  { label: 'Tile', value: 'tile' },
  { label: 'Toothbrush', value: 'toothbrush' },
  { label: 'Transistor', value: 'transistor' },
  { label: 'Wood', value: 'wood' },
  { label: 'Zipper', value: 'zipper' },
];

export default function UploadPanel({
  onFileChange,
  onRun,
  onCategoryChange,
  selectedCategory,
  enableYolo,
  onToggleYolo,
  isLoading,
  hasFile,
  preview,
  fileName,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleFiles(files) {
    const selected = files?.[0];
    if (!selected) return;
    onFileChange(selected, URL.createObjectURL(selected));
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  }

  return (
    <div className="vi-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Configure & Upload Image</h2>
          <p className="text-xs text-muted mt-0.5">
            Select a product category and drop a clear image to analyze.
          </p>
        </div>

        {/* YOLOv8 ROI Toggle */}
        <label className="inline-flex items-center gap-2.5 text-xs text-subtle cursor-pointer select-none">
          <input
            type="checkbox"
            checked={enableYolo}
            onChange={(e) => onToggleYolo?.(e.target.checked)}
            className="w-4 h-4 rounded accent-cyan-accent"
          />
          <span>YOLOv8 ROI cropping</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        {/* Category selector */}
        <div className="md:col-span-4 flex flex-col justify-between gap-4">
          <div>
            <label className="vi-label" htmlFor="category-select">
              1. Product Category
            </label>
            <select
              id="category-select"
              value={selectedCategory}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="vi-input cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value} className="bg-obsidian text-ink">
                  {c.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted mt-2 leading-relaxed">
              Tip: choose a specific category for fastest inference, or use{' '}
              <span className="text-subtle">Auto-Detect</span> to classify automatically.
            </p>
          </div>

          <button
            onClick={onRun}
            disabled={!hasFile || isLoading}
            className="vi-btn-primary w-full py-3 shadow-glowCyan"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-[#041016]/30 border-t-[#041016] rounded-full animate-spin" />
                Running AI Pipeline…
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                  <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" stroke="none" />
                </svg>
                3. Run Defect Inspection
              </>
            )}
          </button>
        </div>

        {/* Dropzone */}
        <div className="md:col-span-8 flex flex-col">
          <span className="vi-label">2. Upload Product Photo</span>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`flex-1 min-h-[168px] cursor-pointer rounded-xl border-2 border-dashed flex items-center justify-center p-5 transition-all ${
              isDragging
                ? 'border-cyan-accent bg-cyan-accent/10'
                : hasFile
                ? 'border-emerald-ok/40 bg-emerald-ok/5 hover:border-cyan-accent/60'
                : 'border-borderhi bg-obsidian/60 hover:border-cyan-accent/50 hover:bg-elevated/40'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />

            {preview ? (
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Selected preview"
                  className="w-24 h-24 rounded-lg object-contain bg-obsidian border border-borderline shrink-0"
                />
                <div className="min-w-0">
                  <span className="vi-badge border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10 mb-1.5">
                    Ready to inspect
                  </span>
                  <p className="text-sm font-medium text-ink truncate max-w-xs" title={fileName}>
                    {fileName}
                  </p>
                  <p className="text-xs text-muted mt-1">
                    Click or drop another image to replace
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <div className="w-11 h-11 rounded-xl bg-elevated border border-borderhi mx-auto flex items-center justify-center text-cyan-bright mb-3">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-5 h-5">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-ink">
                  Drag & drop a product image here, or <span className="text-cyan-bright">browse files</span>
                </p>
                <p className="text-xs font-mono text-muted mt-1.5">
                  Supports JPG · PNG · BMP · TIFF · WebP
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
