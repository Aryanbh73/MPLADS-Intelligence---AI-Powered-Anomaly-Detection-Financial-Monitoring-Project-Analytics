/**
 * MPLADS Intelligence & Monitoring Platform
 * dashboard.js — Institutional Overview Dashboard
 */

import { fetchSummary, fetchFinancialAnalytics, fetchRiskAnalytics, fetchAnomalies } from './api.js';
import { showKpiSkeleton, showSkeletons, showError, fmt, fmtCrore, riskBadge, renderIcons, escapeHtml } from './app.js';
import {
  drawAllocVsExp,
  drawUtilizationDoughnut,
  drawRiskDistribution,
  drawStateUtilization,
} from './charts.js';

let dashboardLoaded = false;

export async function initDashboard(force = false) {
  if (dashboardLoaded && !force) return;
  dashboardLoaded = true;
  await loadDashboard();
}

async function loadDashboard() {
  showKpiSkeleton('dashboard-kpis');
  showSkeletons('dashboard-charts', 4);
  document.getElementById('dashboard-recent-anomalies').innerHTML = '';

  try {
    const [summary, financial, risk, anomalies] = await Promise.all([
      fetchSummary(),
      fetchFinancialAnalytics(),
      fetchRiskAnalytics(),
      fetchAnomalies({ page: 1, page_size: 8 }),
    ]);

    renderKPIs(summary);
    renderCharts(financial, risk);
    renderRecentAnomalies(anomalies.records || []);
    renderIcons();
  } catch (err) {
    showError('dashboard-kpis', err.message);
    document.getElementById('dashboard-charts').innerHTML = '';
  }
}

function renderKPIs(summary) {
  const t  = summary.totals || {};
  const ac = summary.anomaly_counts || {};
  const rd = summary.risk_distribution || [];
  const highCount = rd.find(r => r.risk_level === 'HIGH')?.count || 0;
  const critCount = rd.find(r => r.risk_level === 'CRITICAL')?.count || 0;

  document.getElementById('dashboard-kpis').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">MP / Constituency Records</span>
          <span class="kpi-icon-wrap"><i data-lucide="database" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${(t.total_records || 0).toLocaleString()}</div>
        <div class="kpi-sub">${summary.state_count || 0} states &amp; UTs covered</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Allocation</span>
          <span class="kpi-icon-wrap"><i data-lucide="landmark" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${fmtCrore(t.total_allocated)}</div>
        <div class="kpi-sub">Cumulative entitlement</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Total Expenditure</span>
          <span class="kpi-icon-wrap"><i data-lucide="indian-rupee" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${fmtCrore(t.total_expenditure)}</div>
        <div class="kpi-sub">Reported spending</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Average Utilization</span>
          <span class="kpi-icon-wrap"><i data-lucide="percent" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${fmt(t.avg_utilization)}%</div>
        <div class="kpi-sub">Mean across all records</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Completed Works</span>
          <span class="kpi-icon-wrap"><i data-lucide="check-square" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${Math.round(t.total_completed_works || 0).toLocaleString()}</div>
        <div class="kpi-sub">of ${Math.round(t.total_recommended_works || 0).toLocaleString()} recommended</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-label">Detected Anomalies</span>
          <span class="kpi-icon-wrap"><i data-lucide="shield-alert" class="icon icon-sm"></i></span>
        </div>
        <div class="kpi-value">${ac.flagged_count || 0}</div>
        <div class="kpi-sub">${highCount + critCount} high/critical risk</div>
      </div>
    </div>`;
}

function renderCharts(financial, risk) {
  document.getElementById('dashboard-charts').innerHTML = `
    <div class="charts-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Allocation vs. Expenditure by State</div>
            <div class="card-subtitle">Top 12 states by cumulative allocation (₹ Crore)</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-alloc-exp"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Fund Utilization Distribution</div>
            <div class="card-subtitle">Distribution of MP records across utilization bands</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-util-doughnut"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Analytical Risk Distribution</div>
            <div class="card-subtitle">Classification across all 775 constituency records</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-risk-dist"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Lowest Average Utilization by State</div>
            <div class="card-subtitle">15 states/UTs with lowest mean utilization percentage</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-state-util"></canvas></div>
        </div>
      </div>
    </div>`;

  requestAnimationFrame(() => {
    drawAllocVsExp('chart-alloc-exp', financial.state_summary);
    drawUtilizationDoughnut('chart-util-doughnut', financial.utilization_bands);
    drawRiskDistribution('chart-risk-dist', risk.level_distribution);
    drawStateUtilization('chart-state-util', financial.state_summary);
  });
}

function renderRecentAnomalies(records) {
  const container = document.getElementById('dashboard-recent-anomalies');
  if (!records.length) {
    container.innerHTML = '';
    return;
  }

  const rows = records.map(r => `
    <tr class="clickable" onclick="window._inspectRecord('${escapeHtml(r.id)}')">
      <td class="primary">${escapeHtml(r.mp_name)}</td>
      <td>${escapeHtml(r.constituency)}, ${escapeHtml(r.state)}</td>
      <td>${riskBadge(r.anomaly_level)}</td>
      <td class="num">${fmt(r.risk_score, 1)} / 100</td>
      <td>${riskBadge(r.risk_level)}</td>
      <td class="num">
        <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); window._inspectRecord('${escapeHtml(r.id)}')">
          View details
        </button>
      </td>
    </tr>`).join('');

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Flagged Anomalies for Review</div>
          <div class="card-subtitle">Highest-scoring Isolation Forest outliers — click any record to inspect evidence</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="window._nav('anomalies')">View all anomalies</button>
      </div>
      <div class="table-wrapper" style="border:none;border-radius:0">
        <table>
          <thead>
            <tr>
              <th>MP / Record</th>
              <th>Location</th>
              <th>Anomaly Level</th>
              <th class="num">Risk Score</th>
              <th>Risk Class</th>
              <th class="num">Action</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}
