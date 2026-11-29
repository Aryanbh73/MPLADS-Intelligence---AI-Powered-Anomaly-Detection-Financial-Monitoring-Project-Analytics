/**
 * MPLADS Intelligence & Monitoring Platform
 * app.js — Application shell, navigation, shared utilities
 */

import { checkHealth } from './api.js';
import { initDashboard } from './dashboard.js';
import { initProjects } from './projects.js';
import { initAnomalies } from './anomalies.js';
import { initAnalytics } from './analytics.js';
import { initGeo } from './geo.js';

// ----------------------------------------------------------------
// Navigation
// ----------------------------------------------------------------
const pages = ['dashboard', 'projects', 'anomalies', 'analytics', 'geo', 'about'];

let currentPage = null;

function navigate(pageId) {
  if (currentPage === pageId) return;
  currentPage = pageId;

  // Update pages visibility
  pages.forEach(id => {
    document.getElementById('page-' + id)?.classList.toggle('active', id === pageId);
  });

  // Update nav links
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === pageId);
  });

  // Update topbar title
  const titles = {
    dashboard:  'Dashboard Overview',
    projects:   'MP Records Explorer',
    anomalies:  'Anomaly Detection',
    analytics:  'Financial Analytics',
    geo:        'Geographical Analytics',
    about:      'About & Methodology',
  };
  document.getElementById('topbar-title').textContent = titles[pageId] || '';

  // Initialise page on first visit
  if (pageId === 'dashboard')  initDashboard();
  if (pageId === 'projects')   initProjects();
  if (pageId === 'anomalies')  initAnomalies();
  if (pageId === 'analytics')  initAnalytics();
  if (pageId === 'geo')        initGeo();
}

// ----------------------------------------------------------------
// Shared utility: show/hide loading state inside a container
// ----------------------------------------------------------------
export function showLoading(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="state-container">
      <div class="spinner"></div>
      <p class="state-desc">Loading data…</p>
    </div>`;
}

export function showError(containerId, message) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="state-container">
      <div class="state-icon">⚠️</div>
      <p class="state-title">Could not load data</p>
      <p class="state-desc">${message}</p>
    </div>`;
}

export function showEmpty(containerId, message = 'No records found.') {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="state-container">
      <div class="state-icon">📭</div>
      <p class="state-title">No results</p>
      <p class="state-desc">${message}</p>
    </div>`;
}

// ----------------------------------------------------------------
// Format helpers
// ----------------------------------------------------------------
export function fmt(n, decimals = 1) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return (+n).toFixed(decimals);
}

export function fmtCrore(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const cr = n / 1e7;
  if (cr >= 100) return '₹' + cr.toFixed(0) + ' Cr';
  return '₹' + cr.toFixed(2) + ' Cr';
}

export function fmtLakh(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return '₹' + (n / 1e5).toFixed(1) + ' L';
}

export function riskBadge(level) {
  if (!level) return '';
  const cls = {
    LOW: 'badge-low', MEDIUM: 'badge-medium',
    HIGH: 'badge-high', CRITICAL: 'badge-critical',
  }[level] || 'badge-low';
  return `<span class="badge ${cls}">${level}</span>`;
}

export function scoreBar(score, maxScore, color) {
  const pct = Math.min(100, (score / maxScore) * 100);
  return `
    <div class="score-bar">
      <div class="score-bar-fill" style="width:${pct}%;background:${color}"></div>
    </div>`;
}

// ----------------------------------------------------------------
// API health indicator
// ----------------------------------------------------------------
async function updateStatusDot() {
  const dot  = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  try {
    await checkHealth();
    dot.classList.add('online');
    text.textContent = 'API connected';
  } catch {
    dot.classList.remove('online');
    text.textContent = 'API offline';
  }
}

// ----------------------------------------------------------------
// Boot
// ----------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Wire up nav links
  const sidebar = document.getElementById('sidebar');
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigate(link.dataset.page);
      sidebar?.classList.remove('open');
    });
  });

  // Mobile hamburger
  const hamburger = document.getElementById('hamburger');
  hamburger?.addEventListener('click', () => sidebar.classList.toggle('open'));

  // Check API health
  updateStatusDot();

  // Start on dashboard
  navigate('dashboard');
});
