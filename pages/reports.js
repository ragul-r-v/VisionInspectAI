import { useEffect, useState } from 'react';
import { downloadCSV } from '../lib/csv';
import {
  getInspectionHistory,
  downloadInspectionPdf,
  downloadInspectionHistoryPdf,
} from '../lib/api';
import { getDemoHistory, isDemoMode } from '../lib/demoData';

function SeverityPill({ level }) {
  const styles = {
    Critical: 'border-coral-alert/40 text-coral-bright bg-coral-alert/10',
    High: 'border-coral-alert/30 text-coral-bright bg-coral-alert/10',
    Medium: 'border-amber-warn/40 text-amber-warn bg-amber-warn/10',
    Low: 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10',
  };
  return (
    <span className={`vi-badge font-mono text-[10px] ${styles[level] || 'border-borderhi text-subtle'}`}>
      {level || 'Unknown'}
    </span>
  );
}

export default function Reports() {
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('ALL');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const history = isDemoMode() ? getDemoHistory() : await getInspectionHistory();
        setRows(
          history.map((item) => ({
            id: item.id,
            fileName: item.image_name,
            category: item.category,
            defect: item.defect,
            result: item.result,
            severityLevel: item.severity_level,
            severityScore: item.severity_score,
            username: item.username,
            date: item.created_at
              ? new Date(item.created_at).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : '—',
          }))
        );
      } catch (err) {
        console.error('Failed to load reports:', err);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  async function handleDownloadSingle(id) {
    setDownloadingId(id);
    try {
      await downloadInspectionPdf(id);
    } catch (err) {
      console.error('Download failed:', err);
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleDownloadAll() {
    setIsDownloadingAll(true);
    try {
      await downloadInspectionHistoryPdf();
    } catch (err) {
      console.error('Download all failed:', err);
    } finally {
      setIsDownloadingAll(false);
    }
  }

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      r.fileName?.toLowerCase().includes(q) ||
      r.category?.toLowerCase().includes(q) ||
      r.defect?.toLowerCase().includes(q);
    const matchesResult = resultFilter === 'ALL' || r.result === resultFilter;
    return matchesSearch && matchesResult;
  });

  function handleExportCsv() {
    downloadCSV('visioninspect_reports.csv', filtered, [
      { key: 'id', label: 'ID' },
      { key: 'fileName', label: 'File' },
      { key: 'category', label: 'Category' },
      { key: 'defect', label: 'Defect' },
      { key: 'severityLevel', label: 'Severity' },
      { key: 'severityScore', label: 'Score' },
      { key: 'result', label: 'Result' },
      { key: 'date', label: 'Date' },
    ]);
  }

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            Audit History
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Reports</h1>
          <p className="text-sm text-subtle mt-1">
            Search, filter, and download individual or complete PDF/CSV inspection reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="vi-btn-secondary text-xs px-3.5 py-2"
          >
            Export CSV
          </button>
          <button
            onClick={handleDownloadAll}
            disabled={isDownloadingAll || rows.length === 0}
            className="vi-btn-primary text-xs px-4 py-2"
          >
            {isDownloadingAll ? 'Generating…' : '↓ Full History PDF'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Search file, category, or defect…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="vi-input sm:max-w-sm"
        />
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-card p-1 border border-borderline text-xs">
            {['ALL', 'PASS', 'REJECT'].map((tab) => (
              <button
                key={tab}
                onClick={() => setResultFilter(tab)}
                className={`px-3 py-1 rounded-md font-medium transition-colors ${
                  resultFilter === tab
                    ? 'bg-cyan-accent/15 text-cyan-bright'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {tab === 'ALL' ? 'All' : tab === 'PASS' ? 'Pass' : 'Reject'}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-muted whitespace-nowrap">
            {filtered.length} rows
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="vi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-borderline bg-sidebar/70 text-[11px] font-mono uppercase tracking-wider text-muted">
                <th className="px-6 py-3.5">Image File</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Defect</th>
                <th className="px-4 py-3.5">Severity</th>
                <th className="px-4 py-3.5">Result</th>
                <th className="px-6 py-3.5 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderline text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted font-mono text-xs animate-pulse">
                    Loading inspection reports…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted text-sm">
                    {search || resultFilter !== 'ALL'
                      ? 'No reports match your current filters.'
                      : 'No inspections logged yet — run your first inspection to generate reports.'}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-elevated/40 transition-colors">
                    <td className="px-6 py-3.5">
                      <p className="text-ink font-medium truncate max-w-[220px]" title={row.fileName}>
                        {row.fileName || '—'}
                      </p>
                      <p className="text-[11px] font-mono text-muted mt-0.5">{row.date}</p>
                    </td>
                    <td className="px-4 py-3.5 text-subtle font-mono text-xs capitalize">
                      {row.category?.replaceAll('_', ' ') || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-ink font-mono text-xs capitalize">
                      {row.defect?.replaceAll('_', ' ') || '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <SeverityPill level={row.severityLevel} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`vi-badge font-mono text-[10px] ${
                          row.result === 'PASS'
                            ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                            : 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
                        }`}
                      >
                        {row.result === 'PASS' ? 'Pass' : 'Reject'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => handleDownloadSingle(row.id)}
                        disabled={downloadingId === row.id}
                        className="vi-btn-secondary text-xs px-3 py-1.5"
                      >
                        {downloadingId === row.id ? '…' : '↓ PDF'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
