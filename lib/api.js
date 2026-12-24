export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function getAuthHeaders(includeJson = false) {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("vi_token") : null;

  if (!token) {
    throw new Error("Authentication required. Please sign in again.");
  }

  return includeJson
    ? {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      }
    : {
        Authorization: `Bearer ${token}`,
      };
}

async function parseError(response, fallback) {
  try {
    const data = await response.json();
    return data.detail || fallback;
  } catch {
    const text = await response.text().catch(() => "");
    return text || fallback;
  }
}

export async function checkBackendHealth() {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${API_URL}/`, { signal: controller.signal });
    clearTimeout(id);
    return res.ok;
  } catch {
    return false;
  }
}

export async function loginUser(email, password, loginMode) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: email.trim(),
      password,
      login_mode: loginMode,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseError(response, "Login failed"));
  }
  return response.json();
}

export async function getProfile() {
  const response = await fetch(`${API_URL}/auth/profile`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load profile"));
  }
  return response.json();
}

export async function updateOwnCredentials({ currentPassword, newEmail, newPassword }) {
  const body = { current_password: currentPassword };
  if (newEmail) body.new_email = newEmail.trim();
  if (newPassword) body.new_password = newPassword;

  const response = await fetch(`${API_URL}/auth/profile`, {
    method: "PUT",
    headers: getAuthHeaders(true),
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to update credentials"));
  }
  return response.json();
}

export async function getAllUsers() {
  const response = await fetch(`${API_URL}/auth/users`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load users"));
  }
  return response.json();
}

export async function createUserAccount({ username, password, role }) {
  const response = await fetch(`${API_URL}/auth/users`, {
    method: "POST",
    headers: getAuthHeaders(true),
    body: JSON.stringify({ username: username.trim(), password, role }),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to create account"));
  }
  return response.json();
}

export async function updateUserAccount(userId, payload) {
  const response = await fetch(`${API_URL}/auth/users/${userId}`, {
    method: "PUT",
    headers: getAuthHeaders(true),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to update account"));
  }
  return response.json();
}

export async function deleteUserAccount(userId) {
  const response = await fetch(`${API_URL}/auth/users/${userId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to delete account"));
  }
  return response.json();
}

export async function getModelMetrics() {
  const response = await fetch(`${API_URL}/model-metrics`);
  if (!response.ok) {
    throw new Error("Failed to load model metrics");
  }
  return response.json();
}

export async function getSupervisorWorkflows() {
  const response = await fetch(`${API_URL}/supervisor/workflows`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) return [];
  return response.json();
}

export async function reopenSupervisorWorkflow(inspectionId) {
  const response = await fetch(`${API_URL}/supervisor/workflows/${inspectionId}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to reopen escalation"));
  }
  return response.json();
}

export async function runInspection(file, category, enableYolo = true) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("category", category || "bottle");
  formData.append("enable_yolo", enableYolo ? "true" : "false");

  const response = await fetch(`${API_URL}/inspect`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseError(response, "Inspection failed"));
  }

  const data = await response.json();
  const result = data.inspection_result || {};

  const isUnsupported =
    result.is_ood === true ||
    result.defect_result === "UNSUPPORTED_IMAGE" ||
    result.defect_result === "INVALID_IMAGE";

  return {
    inspectionId: result.inspection_id,
    productCategory: result.category || category || "unknown",
    prediction: result.defect_class || result.defect || "unknown",
    confidence: (() => {
      const value = Number(result.confidence_score ?? result.confidence ?? 0);
      return Math.round(value <= 1 ? value * 100 : value);
    })(),
    isAnomaly: isUnsupported ? false : (result.is_anomaly ?? false),
    isOod: isUnsupported,
    oodDiagnostics: result.ood_diagnostics || null,
    anomalyScore: result.anomaly_score ?? 0,
    threshold: result.threshold ?? null,
    normalizedScore: result.normalized_score ?? null,
    severityScore: result.severity_score ?? 0,
    severityLevel: result.severity_level || "Unknown",
    decision: isUnsupported
      ? "Unsupported"
      : result.defect_result === "PASS"
      ? "Pass"
      : "Reject",
    yoloStatus: result.yolo_status || null,
    classProbabilities: result.class_probabilities || {},
    recommendedAction: result.recommended_action || null,
    processingTime: result.processing_time_ms ?? null,
    qualityReport: result.quality_report || null,
    severityBreakdown: result.severity_breakdown || null,
    bbox: result.bbox || null,
    originalImage: result.images?.original || null,
    croppedImage: result.images?.cropped || null,
    reconstructedImage: result.images?.reconstructed || null,
    heatmapImage: result.images?.heatmap || null,
    processedImage: result.images?.overlay || null,
  };
}

export async function getInspectionHistory() {
  const response = await fetch(`${API_URL}/history`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load inspection history"));
  }
  return response.json();
}

export async function getAnalytics() {
  const response = await fetch(`${API_URL}/analytics`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load analytics"));
  }
  return response.json();
}

export async function getAnalyticsTrends() {
  const response = await fetch(`${API_URL}/analytics/trends`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load trends"));
  }
  return response.json();
}

export async function getRiskAssessment() {
  const response = await fetch(`${API_URL}/analytics/risk-assessment`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load risk assessment"));
  }
  return response.json();
}

export async function getStoredReports() {
  const response = await fetch(`${API_URL}/reports`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error(await parseError(response, "Failed to load reports"));
  }
  return response.json();
}

async function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getInspectionReport(inspectionId) {
  const response = await fetch(`${API_URL}/report/${inspectionId}/pdf`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to download inspection PDF");
  }
  return response.blob();
}

export async function getSupervisorHistoryPDF() {
  const response = await fetch(`${API_URL}/admin/reports/history/pdf`, {
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw new Error("Failed to download supervisor PDF");
  }
  return response.blob();
}

export async function downloadInspectionPdf(inspectionId) {
  const blob = await getInspectionReport(inspectionId);
  await triggerBlobDownload(blob, `inspection_${inspectionId}_report.pdf`);
}

export async function downloadInspectionHistoryPdf() {
  const isAdmin =
    typeof window !== "undefined" &&
    localStorage.getItem("vi_role") === "factory_supervisor";
  const endpoint = isAdmin
    ? `${API_URL}/admin/reports/history/pdf`
    : `${API_URL}/reports/history/pdf`;

  const response = await fetch(endpoint, { headers: getAuthHeaders() });
  if (!response.ok) {
    throw new Error("Failed to download inspection history PDF");
  }
  const blob = await response.blob();
  await triggerBlobDownload(
    blob,
    isAdmin ? "all_inspection_history.pdf" : "my_inspection_history.pdf"
  );
}
