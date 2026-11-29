/**
 * MPLADS Intelligence & Monitoring Platform
 * anomalies.js — Anomaly Detection page
 */

import { fetchAnomalies, fetchAnomaly, exportCSV } from './api.js';
import { showLoading, showError, showEmpty, fmt, fmtCrore, riskBadge } from './app.js';
import { drawAnomalyScoreChart } from './charts.js';

let anomalyState = {
  page: 1, pageSize: 25,
  level: '', stateFilter: '', minScore: '',
  sortBy: 'anomaly_score', sortDir: 'desc',
};

let anomalyPageInitialised = false;

export async function initAnomalies() {
  if (anomalyPageInitialised) return;
  anomalyPageInitialised = true;
  await loadAnomalies();
}

async function loadAnomalies() {
  showLoading('anomalies-table-container');

  const params = {
    page:      anomalyState.page,
    page_size: anomalyState.pageSize,
    sort_by:   anomalyState.sortBy,
    sort_dir:  anomalyState.sortDir,
  };
  if (anomalyState.level)       params.level     = anomalyState.level;
  if (anomalyState.stateFilter) params.state     = anomalyState.stateFilter;
  if (anomalyState.minScore)    params.min_score = anomalyState.minScore;

  try {
    const data = await fetchAnomalies(params);
    renderAnomalyTable(data.records);
    renderAnomalyPagination(data.pagination);
    if (data.records.length) {
      renderAnomalyChart(data.records);
    }
  } catch (err) {
    showError('anomalies-table-container', err.message);
  }
}

function renderAnomalyTable(records) {
  const container = document.getElementById('anomalies-table-container');

  if (!records.length) {
    showEmpty('anomalies-table-container', 'No anomalies match the current filters.');
    return;
  }

  const rows = records.map(r => `
    <tr data-id="${r.id}" onclick="window._openAnomaly('${r.id}')">
      <td class="primary">${r.mp_name}</td>
      <td>${r.state}</td>
      <td>${r.constituency}</td>
      <td>${fmt(r.utilization_percentage)}%</td>
      <td>${fmt(r.completion_rate)}%</td>
      <td><strong style="color:#ea580c">${fmt(r.anomaly_score, 1)}</strong></td>
      <td>${riskBadge(r.anomaly_level)}</td>
      <td>${riskBadge(r.risk_level)}</td>
    </tr>`).join('');

  container.innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>MP Name</th><th>State</th><th>Constituency</th>
            <th>Utilization</th><th>Completion</th>
            <th>Anomaly Score</th><th>Anomaly Level</th><th>Risk Level</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function renderAnomalyPagination(p) {
  const info = `${p.total} flagged records · Page ${p.page} of ${p.total_pages}`;
  document.getElementById('anomalies-pagination').innerHTML = `
    <div class="pagination">
      <span>${info}</span>
      <div class="pagination-controls">
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} onclick="window._anomalyPage(${p.page - 1})">‹</button>
        <button class="page-btn active">${p.page}</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} onclick="window._anomalyPage(${p.page + 1})">›</button>
      </div>
    </div>`;
}

function renderAnomalyChart(records) {
  const wrap = document.getElementById('anomaly-chart-wrap');
  wrap.innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <div class="card-header">
        <div class="card-title">Anomaly Score Distribution</div>
        <div class="card-subtitle">All flagged records by score range</div>
      </div>
      <div class="card-body">
        <div class="chart-container"><canvas id="chart-anomaly-dist"></canvas></div>
      </div>
    </div>`;
  setTimeout(() => drawAnomalyScoreChart('chart-anomaly-dist', records), 50);
}

// ----------------------------------------------------------------
// Detail view
// ----------------------------------------------------------------
window._openAnomaly = async (id) => {
  showLoading('anomalies-table-container');
  document.getElementById('anomalies-pagination').style.display = 'none';
  try {
    const r = await fetchAnomaly(id);
    renderAnomalyDetail(r);
  } catch (err) {
    showError('anomalies-table-container', err.message);
  }
};

window._backToAnomalies = () => {
  document.getElementById('anomalies-pagination').style.display = '';
  loadAnomalies();
};

function renderAnomalyDetail(r) {
  const riskColor = {
    LOW:'#059669', MEDIUM:'#d97706', HIGH:'#ea580c', CRITICAL:'#dc2626'
  }[r.anomaly_level] || '#718096';

  const reasons = (r.anomaly_explanation || '').split(';').filter(Boolean);

  document.getElementById('anomalies-table-container').innerHTML = `
    <button class="back-btn" onclick="window._backToAnomalies()">← Back to anomalies</button>

    <div class="page-header">
      <div class="page-title">${r.mp_name} — Anomaly Detail</div>
      <div class="page-subtitle">${r.house} · ${r.constituency} · ${r.state}</div>
    </div>

    <div class="detail-grid">
      <div class="card"><div class="card-body">
        <div class="detail-section-title">Anomaly Scores</div>
        <div style="display:flex;gap:24px;align-items:center;margin-bottom:16px">
          <div style="text-align:center">
            <div style="font-size:2.4rem;font-weight:800;color:${riskColor}">${fmt(r.anomaly_score, 1)}</div>
            <div style="font-size:.78rem;color:var(--text-muted)">Anomaly Score</div>
            ${riskBadge(r.anomaly_level)}
          </div>
          <div style="text-align:center">
            <div style="font-size:2.4rem;font-weight:800;color:${riskColor}">${fmt(r.risk_score, 1)}</div>
            <div style="font-size:.78rem;color:var(--text-muted)">Risk Score</div>
            ${riskBadge(r.risk_level)}
          </div>
        </div>
        <div class="detail-row"><span class="detail-key">Model Flag</span>
          <span class="detail-value" style="color:#dc2626;font-weight:600">🚩 Flagged as anomalous</span></div>
        <div class="detail-row"><span class="detail-key">Detection Method</span>
          <span class="detail-value">Isolation Forest (ML) + Statistical Comparison</span></div>
      </div></div>

      <div class="card"><div class="card-body">
        <div class="detail-section-title">Key Indicators</div>
        <div class="detail-row"><span class="detail-key">Utilization %</span><span class="detail-value">${fmt(r.utilization_percentage)}%</span></div>
        <div class="detail-row"><span class="detail-key">Completion Rate</span><span class="detail-value">${fmt(r.completion_rate)}%</span></div>
        <div class="detail-row"><span class="detail-key">Allocated</span><span class="detail-value">${fmtCrore(r.allocated_amount)}</span></div>
        <div class="detail-row"><span class="detail-key">Expenditure</span><span class="detail-value">${fmtCrore(r.total_expenditure)}</span></div>
        <div class="detail-row"><span class="detail-key">Unspent Amount</span><span class="detail-value">${fmtCrore(r.unspent_amount)}</span></div>
        <div class="detail-row"><span class="detail-key">Payment Gap %</span><span class="detail-value">${fmt(r.payment_gap_percentage)}%</span></div>
        <div class="detail-row"><span class="detail-key">Completion-Utilization Gap</span><span class="detail-value">${fmt(r.completion_utilization_gap)}%</span></div>
      </div></div>
    </div>

    <div class="card">
      <div class="card-header"><div class="card-title">Why was this record flagged?</div></div>
      <div class="card-body">
        ${reasons.length
          ? `<div class="explanation-box">${reasons.map(e => `<div style="padding:4px 0;border-bottom:1px solid #f1f5f9">⚠️ ${e.trim()}</div>`).join('')}</div>`
          : '<p style="color:var(--text-muted)">Unusual combination of multiple implementation indicators.</p>'
        }
        <div class="disclaimer-box" style="margin-top:14px">
          ⚠️ <strong>Analytical notice:</strong> This record was identified as statistically unusual by the Isolation Forest model and statistical comparison against peer records. This does <strong>not</strong> imply fraud, corruption, or wrongdoing. It indicates patterns that differ significantly from typical records and may benefit from further administrative review. All findings should be verified against official MPLADS records.
        </div>
      </div>
    </div>`;
}

// ----------------------------------------------------------------
// Filter wiring (called from HTML)
// ----------------------------------------------------------------
window._anomalyPage = (page) => {
  anomalyState.page = page;
  loadAnomalies();
};

window._applyAnomalyFilters = () => {
  anomalyState.level       = document.getElementById('anom-filter-level')?.value || '';
  anomalyState.stateFilter = document.getElementById('anom-filter-state')?.value || '';
  anomalyState.minScore    = document.getElementById('anom-filter-minscore')?.value || '';
  anomalyState.page = 1;
  loadAnomalies();
};
