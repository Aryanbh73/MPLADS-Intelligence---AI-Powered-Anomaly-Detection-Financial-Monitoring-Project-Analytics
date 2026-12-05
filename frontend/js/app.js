/**
 * MPLADS Intelligence & Monitoring Platform
 * app.js — Application shell, routing, shared helpers, toasts, skeletons
 */

import { checkHealth } from './api.js';
import { initDashboard } from './dashboard.js';
import { initProjects, openProjectById } from './projects.js';
import { initAnomalies } from './anomalies.js';
import { initAnalytics } from './analytics.js';
import { initGeo } from './geo.js';
import { initReports } from './reports.js';

const PAGES = ['dashboard', 'projects', 'anomalies', 'analytics', 'geo', 'reports', 'about'];

const TITLES = {
  dashboard: 'Dashboard',
  projects:  'Work Explorer',
  anomalies: 'Anomaly Detection',
  analytics: 'Financial Analytics',
  geo:       'Geographic Analytics',
  reports:   'Reports',
  about:     'Methodology',
};

let currentPage = null;

export function renderIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<i data-lucide="check-circle-2" class="icon icon-sm"></i><span>${message}</span>`;
  container.appendChild(el);
  renderIcons();
  setTimeout(() => el.remove(), 3000);
}

export function navigate(pageId, forceRefresh = false) {
  if (!PAGES.includes(pageId)) pageId = 'dashboard';
  if (currentPage === pageId && !forceRefresh) return;
  currentPage = pageId;

  PAGES.forEach(id => {
    document.getElementById('page-' + id)?.classList.toggle('active', id === pageId);
  });

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === pageId);
  });

  document.getElementById('topbar-title').textContent = TITLES[pageId] || 'Dashboard';

  if (pageId === 'dashboard') initDashboard(forceRefresh);
  if (pageId === 'projects')  initProjects(forceRefresh);
  if (pageId === 'anomalies') initAnomalies(forceRefresh);
  if (pageId === 'analytics') initAnalytics(forceRefresh);
  if (pageId === 'geo')       initGeo(forceRefresh);
  if (pageId === 'reports')   initReports(forceRefresh);

  renderIcons();
}

window._nav = (pageId) => navigate(pageId);
window._inspectRecord = async (id) => {
  navigate('projects');
  await openProjectById(id);
};

// ----------------------------------------------------------------
// Loading Skeletons, Error & Empty States
// ----------------------------------------------------------------
export function showSkeletons(containerId, count = 4) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const bars = Array.from({ length: count }, () =>
    `<div class="skeleton" style="height:44px;margin-bottom:8px;"></div>`
  ).join('');
  el.innerHTML = `<div class="card"><div class="card-body">${bars}</div></div>`;
}

export function showKpiSkeleton(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const cards = Array.from({ length: 6 }, () =>
    `<div class="kpi-card"><div class="skeleton" style="height:12px;width:60%"></div><div class="skeleton" style="height:24px;width:80%"></div><div class="skeleton" style="height:10px;width:50%"></div></div>`
  ).join('');
  el.innerHTML = `<div class="kpi-grid">${cards}</div>`;
}

export function showError(containerId, message) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="state-container">
      <i data-lucide="alert-circle" class="icon icon-lg" style="color:var(--danger)"></i>
      <div class="state-title">Unable to load data</div>
      <div class="state-desc">${escapeHtml(message)}</div>
    </div>`;
  renderIcons();
}

export function showEmpty(containerId, message = 'No matching records found.') {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="state-container">
      <i data-lucide="inbox" class="icon icon-lg" style="color:var(--text-muted)"></i>
      <div class="state-title">No results</div>
      <div class="state-desc">${escapeHtml(message)}</div>
    </div>`;
  renderIcons();
}

// ----------------------------------------------------------------
// Formatters & Helpers
// ----------------------------------------------------------------
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fmt(n, decimals = 1) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return Number(n).toFixed(decimals);
}

export function fmtCrore(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const cr = n / 1e7;
  if (Math.abs(cr) >= 100) return '₹' + cr.toFixed(0) + ' Cr';
  return '₹' + cr.toFixed(2) + ' Cr';
}

export function riskBadge(level) {
  if (!level) return '<span class="risk-pill">—</span>';
  const norm = String(level).toUpperCase();
  const cls = {
    LOW: 'risk-low',
    MEDIUM: 'risk-medium',
    HIGH: 'risk-high',
    CRITICAL: 'risk-critical',
  }[norm] || 'risk-low';
  return `<span class="risk-pill ${cls}"><span class="dot"></span>${norm}</span>`;
}

// ----------------------------------------------------------------
// API Health
// ----------------------------------------------------------------
async function updateStatusDot() {
  const dot  = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  try {
    await checkHealth();
    dot.classList.remove('offline');
    dot.classList.add('online');
    text.textContent = 'API Online';
  } catch {
    dot.classList.remove('online');
    dot.classList.add('offline');
    text.textContent = 'API Offline';
  }
}

// ----------------------------------------------------------------
// Boot
// ----------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  const sidebar  = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  const hamburger = document.getElementById('hamburger');

  const closeDrawer = () => {
    sidebar?.classList.remove('open');
    backdrop?.classList.remove('visible');
  };

  hamburger?.addEventListener('click', () => {
    const isOpen = sidebar.classList.toggle('open');
    backdrop.classList.toggle('visible', isOpen);
  });

  backdrop?.addEventListener('click', closeDrawer);

  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      navigate(link.dataset.page);
      closeDrawer();
    });
  });

  document.getElementById('btn-refresh')?.addEventListener('click', () => {
    updateStatusDot();
    navigate(currentPage || 'dashboard', true);
    showToast('View refreshed');
  });

  updateStatusDot();
  navigate('dashboard');
  renderIcons();
});
