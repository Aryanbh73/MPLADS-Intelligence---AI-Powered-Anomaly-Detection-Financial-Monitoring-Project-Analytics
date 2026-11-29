/**
 * MPLADS Intelligence & Monitoring Platform
 * analytics.js — Financial Analytics page
 */

import { fetchFinancialAnalytics, fetchRiskAnalytics, exportCSV } from './api.js';
import { showLoading, showError, fmt, fmtCrore } from './app.js';
import { drawAllocVsExp, drawRiskComponentRadar, drawStateUtilization } from './charts.js';

let analyticsLoaded = false;

export async function initAnalytics() {
  if (analyticsLoaded) return;
  analyticsLoaded = true;
  await loadAnalytics();
}

async function loadAnalytics() {
  showLoading('analytics-content');

  try {
    const [financial, risk] = await Promise.all([
      fetchFinancialAnalytics(),
      fetchRiskAnalytics(),
    ]);
    renderAnalytics(financial, risk);
  } catch (err) {
    showError('analytics-content', err.message);
  }
}

function renderAnalytics(financial, risk) {
  const s = financial.overall_stats || {};

  document.getElementById('analytics-content').innerHTML = `
    <!-- Summary Stats -->
    <div class="kpi-grid" style="margin-bottom:20px">
      <div class="kpi-card blue">
        <div class="kpi-label">Avg Utilization</div>
        <div class="kpi-value">${fmt(s.avg_utilization)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_utilization)}% – ${fmt(s.max_utilization)}%</div>
      </div>
      <div class="kpi-card green">
        <div class="kpi-label">Avg Completion Rate</div>
        <div class="kpi-value">${fmt(s.avg_completion)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_completion)}% – ${fmt(s.max_completion)}%</div>
      </div>
      <div class="kpi-card yellow">
        <div class="kpi-label">Avg Payment Gap</div>
        <div class="kpi-value">${fmt(s.avg_payment_gap)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_payment_gap)}% – ${fmt(s.max_payment_gap)}%</div>
      </div>
    </div>

    <!-- Charts Row -->
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="card">
        <div class="card-header">
          <div class="card-title">Allocation vs Expenditure (Top 15 States)</div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-alloc-chart"></canvas></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">Average Utilization by State (Lowest 20)</div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-util-chart"></canvas></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">Risk Score Component Averages</div>
          <div class="card-subtitle">Radar of avg component scores (max values: 25, 25, 20, 15, 15)</div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-radar-chart"></canvas></div>
        </div>
      </div>
      <div class="card">
        <div class="card-header">
          <div class="card-title">State-wise Summary Table</div>
        </div>
        <div class="card-body" style="padding:0;overflow-x:auto">
          ${renderStateSummaryTable(financial.state_summary)}
        </div>
      </div>
    </div>

    <!-- Export -->
    <div class="card">
      <div class="card-header">
        <div class="card-title">Export Data</div>
        <div class="card-subtitle">Download CSV reports</div>
      </div>
      <div class="card-body" style="display:flex;gap:12px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="window._exportRisk()">⬇ All Records (Risk)</button>
        <button class="btn btn-outline" onclick="window._exportAnomalies()">⬇ Flagged Anomalies</button>
      </div>
    </div>`;

  setTimeout(() => {
    drawAllocVsExp('analytics-alloc-chart', financial.state_summary);
    drawStateUtilization('analytics-util-chart', financial.state_summary);
    drawRiskComponentRadar('analytics-radar-chart', risk.component_averages);
  }, 50);
}

function renderStateSummaryTable(states) {
  const rows = states.map(r => `
    <tr>
      <td class="primary">${r.state}</td>
      <td>${r.mp_count}</td>
      <td>${fmtCrore(r.total_allocated)}</td>
      <td>${fmtCrore(r.total_expenditure)}</td>
      <td>${fmt(r.avg_utilization)}%</td>
      <td>${fmt(r.avg_completion_rate)}%</td>
    </tr>`).join('');

  return `
    <table>
      <thead>
        <tr>
          <th>State</th><th>MPs</th><th>Allocated</th>
          <th>Expenditure</th><th>Avg Utilization</th><th>Avg Completion</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

window._exportRisk       = () => exportCSV('risk');
window._exportAnomalies  = () => exportCSV('anomalies');
