import DEMO_SAMPLES from '../public/demo/samples.json';

export function isDemoMode() {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('vi_demo') === 'true';
}

export function getDemoSamples() {
  return DEMO_SAMPLES;
}

export function getDemoHistory() {
  const baseTime = Date.now() - DEMO_SAMPLES.length * 3600 * 1000;
  return DEMO_SAMPLES.map((s, idx) => ({
    id: idx + 1,
    image_name: s.fileName,
    category: s.productCategory,
    defect: s.prediction,
    result: s.decision === 'Pass' ? 'PASS' : 'REJECT',
    confidence: s.confidence,
    anomaly_score: s.anomalyScore,
    threshold: s.threshold,
    severity_score: s.severityScore,
    severity_level: s.severityLevel,
    recommended_action: s.recommendedAction,
    username: 'demo@visioninspect.ai',
    created_at: new Date(baseTime + idx * 3600 * 1000).toISOString(),
  })).reverse();
}

export function getDemoAnalytics() {
  const total = DEMO_SAMPLES.length;
  const passed = DEMO_SAMPLES.filter((s) => s.decision === 'Pass').length;
  const rejected = total - passed;
  return {
    total_images: total,
    normal_count: passed,
    defect_count: rejected,
    pass_rate: total ? Number(((passed / total) * 100).toFixed(1)) : 0,
  };
}

export function getDemoTrends() {
  const history = getDemoHistory();
  const total = history.length;
  const rejected = history.filter((h) => h.result === 'REJECT').length;
  const passed = total - rejected;
  return {
    summary: {
      total_inspections: total,
      pass_rate: total ? Number(((passed / total) * 100).toFixed(1)) : 0,
      defect_rate: total ? Number(((rejected / total) * 100).toFixed(1)) : 0,
      anomalous_count: rejected,
      severity_distribution: {
        Critical: history.filter((h) => h.severity_level === 'Critical').length,
        High: history.filter((h) => h.severity_level === 'High').length,
        Medium: history.filter((h) => h.severity_level === 'Medium').length,
        Low: history.filter((h) => h.severity_level === 'Low').length,
      },
    },
  };
}

export function getDemoRisk() {
  const history = getDemoHistory();
  const levels = {};
  history.forEach((h) => {
    const rate = h.result === 'REJECT' ? 100.0 : 0.0;
    levels[h.category] = {
      total_inspections: 1,
      defective_units: h.result === 'REJECT' ? 1 : 0,
      defect_rate_pct: rate,
      risk_level: rate > 30 ? 'HIGH RISK' : 'LOW RISK',
      recommended_action: h.recommended_action,
    };
  });
  return {
    overall_defect_rate: 75.0,
    total_units_inspected: history.length,
    category_risk_levels: levels,
  };
}
