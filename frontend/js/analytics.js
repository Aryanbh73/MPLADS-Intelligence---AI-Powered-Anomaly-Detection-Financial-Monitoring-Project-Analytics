/**
 * MPLADS Intelligence & Monitoring Platform
 * analytics.js — Financial Analytics Page
 */

import { fetchFinancialAnalytics, fetchRiskAnalytics, exportCSV } from './api.js';
import { showKpiSkeleton, showSkeletons, showError, fmt, fmtCrore, renderIcons, escapeHtml, showToast } from './app.js';
import { drawAllocVsExp, drawRiskComponentRadar, drawStateUtilization } from './charts.js';

let analyticsLoaded = false;

export async function initAnalytics(force = false) {
  if (analyticsLoaded && !force) return;
  analyticsLoaded = true;
  await loadAnalytics();
}

async function loadAnalytics() {
  showKpiSkeleton('analytics-content');

  try {
    const [financial, risk] = await Promise.all([
      fetchFinancialAnalytics(),
      fetchRiskAnalytics(),
    ]);
    renderAnalytics(financial, risk);
    renderIcons();
  } catch (err) {
    showError('analytics-content', err.message);
  }
}

function renderAnalytics(financial, risk) {
  const s = financial.overall_stats || {};
  const states = financial.state_summary || [];
  const totalUnspent = states.reduce((acc, r) => acc + (r.total_unspent || 0), 0);

  document.getElementById('analytics-content').innerHTML = `
    <div class="kpi-grid" style="grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom:20px">
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Mean Utilization</span></div>
        <div class="kpi-value">${fmt(s.avg_utilization)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_utilization)}% – ${fmt(s.max_utilization)}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Mean Completion Rate</span></div>
        <div class="kpi-value">${fmt(s.avg_completion)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_completion)}% – ${fmt(s.max_completion)}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Mean Payment Gap</span></div>
        <div class="kpi-value">${fmt(s.avg_payment_gap)}%</div>
        <div class="kpi-sub">Range: ${fmt(s.min_payment_gap)}% – ${fmt(s.max_payment_gap)}%</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Total Unspent Balance</span></div>
        <div class="kpi-value">${fmtCrore(totalUnspent)}</div>
        <div class="kpi-sub">Across ${states.length} states &amp; UTs</div>
      </div>
    </div>

    <div class="charts-grid" style="margin-bottom:20px">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Allocation vs. Expenditure (Top 12 States)</div>
            <div class="card-subtitle">Cumulative ₹ Crore comparison</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-alloc-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Lowest Average Utilization (15 States)</div>
            <div class="card-subtitle">States with lowest mean utilization %</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-util-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Risk Component Profile</div>
            <div class="card-subtitle">Mean score per risk dimension across dataset</div>
          </div>
        </div>
        <div class="card-body">
          <div class="chart-container"><canvas id="analytics-radar-chart"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">State-Wise Financial Summary</div>
            <div class="card-subtitle">Sorted by cumulative allocation</div>
          </div>
          <button id="btn-analytics-export" class="btn btn-outline btn-sm">
            <i data-lucide="download" class="icon icon-sm"></i>
            <span>CSV</span>
          </button>
        </div>
        <div class="table-wrapper" style="border:none;border-radius:0;max-height:286px;overflow-y:auto">
          ${renderStateSummaryTable(states)}
        </div>
      </div>
    </div>`;

  document.getElementById('btn-analytics-export')?.addEventListener('click', () => {
    exportCSV('risk');
    showToast('Downloading risk & financial CSV');
  });

  requestAnimationFrame(() => {
    drawAllocVsExp('analytics-alloc-chart', states);
    drawStateUtilization('analytics-util-chart', states);
    drawRiskComponentRadar('analytics-radar-chart', risk.component_averages);
  });
}

function renderStateSummaryTable(states) {
  const rows = states.map(r => `
    <tr>
      <td class="primary">${escapeHtml(r.state)}</td>
      <td class="num">${r.mp_count}</td>
      <td class="num">${fmtCrore(r.total_allocated)}</td>
      <td class="num">${fmtCrore(r.total_expenditure)}</td>
      <td class="num">${fmtCrore(r.total_unspent)}</td>
      <td class="num">${fmt(r.avg_utilization)}%</td>
      <td class="num">${fmt(r.avg_completion_rate)}%</td>
    </tr>`).join('');

  return `
    <table>
      <thead>
        <tr>
          <th>State / UT</th>
          <th class="num">MPs</th>
          <th class="num">Allocated</th>
          <th class="num">Expenditure</th>
          <th class="num">Unspent</th>
          <th class="num">Avg Util</th>
          <th class="num">Avg Comp</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}
