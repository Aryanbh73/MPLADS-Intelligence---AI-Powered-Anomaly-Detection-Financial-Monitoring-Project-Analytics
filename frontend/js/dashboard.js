/**
 * MPLADS Intelligence & Monitoring Platform
 * dashboard.js — Dashboard page logic
 */

import { fetchSummary, fetchFinancialAnalytics, fetchRiskAnalytics } from './api.js';
import { showLoading, showError, fmt, fmtCrore, riskBadge } from './app.js';
import {
  drawAllocVsExp,
  drawUtilizationDoughnut,
  drawRiskDistribution,
  drawStateUtilization,
} from './charts.js';

let dashboardLoaded = false;

export async function initDashboard() {
  if (dashboardLoaded) return;
  dashboardLoaded = true;
  await loadDashboard();
}

async function loadDashboard() {
  showLoading('dashboard-kpis');
  showLoading('dashboard-charts');

  try {
    const [summary, financial, risk] = await Promise.all([
      fetchSummary(),
      fetchFinancialAnalytics(),
      fetchRiskAnalytics(),
    ]);

    renderKPIs(summary);
    renderCharts(summary, financial, risk);
    renderTopRisk(risk.top_risk_records);
  } catch (err) {
    showError('dashboard-kpis', err.message);
    showError('dashboard-charts', '');
  }
}

function renderKPIs(summary) {
  const t  = summary.totals || {};
  const ac = summary.anomaly_counts || {};
  const rd = summary.risk_distribution || [];

  const highRisk = rd.find(r => r.risk_level === 'HIGH')?.count || 0;
  const critRisk = rd.find(r => r.risk_level === 'CRITICAL')?.count || 0;

  document.getElementById('dashboard-kpis').innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card blue">
        <div class="kpi-label">Total MP Records</div>
        <div class="kpi-value">${(t.total_records || 0).toLocaleString()}</div>
        <div class="kpi-sub">${summary.state_count} states / UTs</div>
      </div>
      <div class="kpi-card green">
        <div class="kpi-label">Total Allocated</div>
        <div class="kpi-value">${fmtCrore(t.total_allocated)}</div>
        <div class="kpi-sub">Across all constituencies</div>
      </div>
      <div class="kpi-card blue">
        <div class="kpi-label">Total Expenditure</div>
        <div class="kpi-value">${fmtCrore(t.total_expenditure)}</div>
        <div class="kpi-sub">Avg utilization: ${fmt(t.avg_utilization)}%</div>
      </div>
      <div class="kpi-card yellow">
        <div class="kpi-label">Completed Works</div>
        <div class="kpi-value">${(t.total_completed_works || 0).toLocaleString()}</div>
        <div class="kpi-sub">of ${(t.total_recommended_works || 0).toLocaleString()} recommended</div>
      </div>
      <div class="kpi-card orange">
        <div class="kpi-label">Flagged Anomalies</div>
        <div class="kpi-value">${ac.flagged_count || 0}</div>
        <div class="kpi-sub">Isolation Forest model</div>
      </div>
      <div class="kpi-card red">
        <div class="kpi-label">High / Critical Risk</div>
        <div class="kpi-value">${highRisk + critRisk}</div>
        <div class="kpi-sub">Records for review</div>
      </div>
    </div>`;
}

function renderCharts(summary, financial, risk) {
  document.getElementById('dashboard-charts').innerHTML = `
    <div class="charts-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Allocation vs Expenditure by State</div>
            <div class="card-subtitle">Top 15 states by allocation (₹ Crore)</div>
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
            <div class="card-subtitle">MP records by utilization percentage band</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-util-doughnut"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Risk Level Distribution</div>
            <div class="card-subtitle">Records by composite risk score</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-risk-dist"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Average Utilization by State</div>
            <div class="card-subtitle">Bottom 20 states (lowest first)</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="chart-state-util"></canvas></div>
        </div>
      </div>
    </div>`;

  // Draw all four charts
  setTimeout(() => {
    drawAllocVsExp('chart-alloc-exp', financial.state_summary);
    drawUtilizationDoughnut('chart-util-doughnut', financial.utilization_bands);
    drawRiskDistribution('chart-risk-dist', risk.level_distribution);
    drawStateUtilization('chart-state-util', financial.state_summary);
  }, 50);
}

function renderTopRisk(records) {
  if (!records?.length) return;

  const rows = records.map(r => `
    <tr>
      <td class="primary">${r.mp_name}</td>
      <td>${r.state}</td>
      <td>${r.constituency}</td>
      <td>${fmt(r.utilization_percentage)}%</td>
      <td>${fmt(r.completion_rate)}%</td>
      <td><strong>${fmt(r.risk_score, 1)}</strong></td>
      <td>${riskBadge(r.risk_level)}</td>
    </tr>`).join('');

  document.getElementById('dashboard-top-risk').innerHTML = `
    <div class="card" style="margin-top:16px">
      <div class="card-header">
        <div>
          <div class="card-title">Top 10 High-Risk Records</div>
          <div class="card-subtitle">Sorted by composite risk score</div>
        </div>
      </div>
      <div class="table-wrapper" style="border:none;border-radius:0;box-shadow:none">
        <table>
          <thead>
            <tr>
              <th>MP Name</th><th>State</th><th>Constituency</th>
              <th>Utilization</th><th>Completion</th>
              <th>Risk Score</th><th>Level</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}
