/**
 * MPLADS Intelligence & Monitoring Platform
 * reports.js — Structured Data Export & Reports Page
 */

import { exportCSV, fetchSummary } from './api.js';
import { showSkeletons, showError, renderIcons, showToast } from './app.js';

let reportsLoaded = false;

export async function initReports(force = false) {
  if (reportsLoaded && !force) return;
  reportsLoaded = true;
  await loadReports();
}

async function loadReports() {
  showSkeletons('reports-content', 3);
  try {
    const summary = await fetchSummary();
    const total = summary.totals?.total_records || 0;
    const flagged = summary.anomaly_counts?.flagged_count || 0;

    document.getElementById('reports-content').innerHTML = `
      <div class="reports-grid">
        <div class="card report-card">
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;color:var(--navy-900)">
              <i data-lucide="file-spreadsheet" class="icon"></i>
              <h3 class="card-title">Complete MP Risk &amp; Financial Dataset</h3>
            </div>
            <p style="font-size:13px;color:var(--text-secondary);line-height:1.55">
              Full export of all MP/constituency records including allocated amounts, expenditure, utilization, work counts, composite risk scores, and Isolation Forest anomaly scores.
            </p>
            <div class="report-meta">
              Format: CSV · Records: ${total.toLocaleString()} · Source: SQLite DB
            </div>
          </div>
          <div style="padding:12px 18px;border-top:1px solid var(--border-color);background:var(--bg-subtle)">
            <button id="dl-risk-csv" class="btn btn-primary btn-sm" style="width:100%">
              <i data-lucide="download" class="icon icon-sm"></i>
              <span>Download Risk Dataset (CSV)</span>
            </button>
          </div>
        </div>

        <div class="card report-card">
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;color:var(--navy-900)">
              <i data-lucide="shield-alert" class="icon"></i>
              <h3 class="card-title">Flagged Anomalies &amp; Explanations</h3>
            </div>
            <p style="font-size:13px;color:var(--text-secondary);line-height:1.55">
              Filtered export containing only records flagged as statistical outliers by Isolation Forest, along with natural-language anomaly explanations and risk reasons.
            </p>
            <div class="report-meta">
              Format: CSV · Records: ${flagged.toLocaleString()} · Sorted by Anomaly Score
            </div>
          </div>
          <div style="padding:12px 18px;border-top:1px solid var(--border-color);background:var(--bg-subtle)">
            <button id="dl-anom-csv" class="btn btn-accent btn-sm" style="width:100%">
              <i data-lucide="download" class="icon icon-sm"></i>
              <span>Download Flagged Anomalies (CSV)</span>
            </button>
          </div>
        </div>

        <div class="card report-card">
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;color:var(--navy-900)">
              <i data-lucide="book-open" class="icon"></i>
              <h3 class="card-title">Methodology &amp; Disclaimer Notice</h3>
            </div>
            <p style="font-size:13px;color:var(--text-secondary);line-height:1.55">
              All exported reports reflect MP/constituency-level summary data (August 2026 snapshot). Analytical risk scores and outlier flags do not constitute evidence of fraud.
            </p>
            <div class="report-meta">
              PDF generation is not enabled in this local build.
            </div>
          </div>
          <div style="padding:12px 18px;border-top:1px solid var(--border-color);background:var(--bg-subtle)">
            <button class="btn btn-outline btn-sm" style="width:100%" onclick="window._nav('about')">
              <i data-lucide="external-link" class="icon icon-sm"></i>
              <span>Review Methodology</span>
            </button>
          </div>
        </div>
      </div>`;

    document.getElementById('dl-risk-csv')?.addEventListener('click', () => {
      exportCSV('risk');
      showToast('Exporting complete risk dataset (CSV)');
    });

    document.getElementById('dl-anom-csv')?.addEventListener('click', () => {
      exportCSV('anomalies');
      showToast('Exporting flagged anomalies (CSV)');
    });

    renderIcons();
  } catch (err) {
    showError('reports-content', err.message);
  }
}
