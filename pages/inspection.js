import { useState } from 'react';
import UploadPanel from '../components/UploadPanel';
import InspectionResult from '../components/InspectionResult';
import Toast from '../components/Toast';
import { runInspection } from '../lib/api';

export default function Inspection() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('auto');
  const [enableYolo, setEnableYolo] = useState(true);
  const [latestResult, setLatestResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState(null);

  function handleFileChange(selectedFile, previewUrl) {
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
      if (result.severityLevel === 'Critical' || result.severityLevel === 'High') {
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
        message: err.message || 'Inspection failed — verify backend is running.',
        level: 'critical',
      });
    } finally {
      setIsLoading(false);
    }
  }

  const currentStep = latestResult ? 3 : file ? 2 : 1;

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            Inspection Console
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Analyze a Product Image
          </h1>
          <p className="text-sm text-subtle mt-1">
            Follow the 3 simple steps below to detect anomalies, view heatmaps, and export PDFs.
          </p>
        </div>

        {/* Simple 3-step indicator */}
        <div className="flex items-center gap-2 text-xs font-mono">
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

      <UploadPanel
        onFileChange={handleFileChange}
        onRun={handleRun}
        onCategoryChange={setSelectedCategory}
        selectedCategory={selectedCategory}
        enableYolo={enableYolo}
        onToggleYolo={setEnableYolo}
        isLoading={isLoading}
        hasFile={!!file}
        preview={preview}
        fileName={fileName}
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
