/**
 * MPLADS Intelligence & Monitoring Platform
 * api.js — All fetch calls to the Flask backend live here.
 *
 * Every function returns a plain object (or throws an Error).
 * No business logic lives here — just HTTP + JSON parsing.
 */

const API_BASE = 'http://localhost:5000';

/**
 * Core fetch wrapper.
 * - Throws a descriptive Error on HTTP or network failure.
 * - Parses JSON and returns the `data` field from the response.
 */
async function apiFetch(path) {
  const res = await fetch(API_BASE + path);
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || `HTTP ${res.status} at ${path}`);
  }
  return json.data;
}

// --- Health ---
export async function checkHealth() {
  return apiFetch('/api/health');
}

// --- Dashboard ---
export async function fetchSummary() {
  return apiFetch('/api/dashboard/summary');
}

// --- Filters (dropdown options) ---
export async function fetchFilters() {
  return apiFetch('/api/filters');
}

// --- Projects (MP records) ---
export async function fetchProjects(params = {}) {
  const q = new URLSearchParams(params).toString();
  return apiFetch(`/api/projects${q ? '?' + q : ''}`);
}

export async function fetchProject(id) {
  return apiFetch(`/api/projects/${id}`);
}

// --- Anomalies ---
export async function fetchAnomalies(params = {}) {
  const q = new URLSearchParams(params).toString();
  return apiFetch(`/api/anomalies${q ? '?' + q : ''}`);
}

export async function fetchAnomaly(id) {
  return apiFetch(`/api/anomalies/${id}`);
}

// --- Analytics ---
export async function fetchFinancialAnalytics() {
  return apiFetch('/api/analytics/financial');
}

export async function fetchRiskAnalytics() {
  return apiFetch('/api/analytics/risk');
}

export async function fetchUtilizationData(state) {
  const q = state ? `?state=${encodeURIComponent(state)}` : '';
  return apiFetch(`/api/analytics/utilization${q}`);
}

// --- Export ---
export function exportCSV(type = 'risk') {
  window.location.href = `${API_BASE}/api/reports/export?type=${type}`;
}
