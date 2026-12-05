/**
 * MPLADS Intelligence & Monitoring Platform
 * anomalies.js — Anomaly Detection & Investigation View
 */

import { fetchAnomalies, fetchAnomaly, fetchFilters, fetchSummary } from './api.js';
import { showSkeletons, showError, showEmpty, fmt, fmtCrore, riskBadge, renderIcons, escapeHtml } from './app.js';
import { drawAnomalyScoreChart } from './charts.js';

const anomalyState = {
  page: 1,
  pageSize: 25,
  level: '',
  stateFilter: '',
  minScore: '',
};

let initialized = false;
let filtersLoaded = false;

export async function initAnomalies(force = false) {
  if (!initialized) {
    initialized = true;
    wireControls();
  }
  if (!filtersLoaded) {
    await loadStateDropdown();
    filtersLoaded = true;
  }

  document.getElementById('anomalies-filters-bar').style.display = 'flex';
  document.getElementById('anomalies-pagination').style.display = '';
  if (force || !document.getElementById('anomalies-table-container').innerHTML.trim()) {
    await loadAnomalies();
  }
}

function wireControls() {
  document.getElementById('anom-apply-btn')?.addEventListener('click', () => {
    anomalyState.level       = document.getElementById('anom-filter-level')?.value || '';
    anomalyState.stateFilter = document.getElementById('anom-filter-state')?.value || '';
    anomalyState.minScore    = document.getElementById('anom-filter-minscore')?.value || '';
    anomalyState.page = 1;
    loadAnomalies();
  });

  document.getElementById('anom-clear-btn')?.addEventListener('click', () => {
    document.getElementById('anom-filter-level').value = '';
    document.getElementById('anom-filter-state').value = '';
    document.getElementById('anom-filter-minscore').value = '';
    anomalyState.level = '';
    anomalyState.stateFilter = '';
    anomalyState.minScore = '';
    anomalyState.page = 1;
    loadAnomalies();
  });
}

async function loadStateDropdown() {
  try {
    const f = await fetchFilters();
    const sel = document.getElementById('anom-filter-state');
    (f.states || []).forEach(s => {
      sel.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`);
    });
  } catch (err) {
    console.warn('Could not load states:', err.message);
  }
}

async function loadAnomalies() {
  showSkeletons('anomalies-table-container', 6);
  document.getElementById('anomalies-pagination').innerHTML = '';

  const params = {
    page:      anomalyState.page,
    page_size: anomalyState.pageSize,
    sort_by:   'anomaly_score',
    sort_dir:  'desc',
  };
  if (anomalyState.level)       params.level     = anomalyState.level;
  if (anomalyState.stateFilter) params.state     = anomalyState.stateFilter;
  if (anomalyState.minScore)    params.min_score = anomalyState.minScore;

  try {
    const [data, summary] = await Promise.all([
      fetchAnomalies(params),
      fetchSummary(),
    ]);

    renderSummaryKPIs(summary, data.pagination.total);
    if ((data.records || []).length) {
      renderAnomalyChart(data.records);
    } else {
      document.getElementById('anomaly-chart-wrap').innerHTML = '';
    }
    renderAnomalyTable(data.records || []);
    renderAnomalyPagination(data.pagination);
    renderIcons();
  } catch (err) {
    showError('anomalies-table-container', err.message);
  }
}

function renderSummaryKPIs(summary, matchingCount) {
  const ac = summary.anomaly_counts || {};
  const rd = summary.risk_distribution || [];
  const highCount = rd.find(r => r.risk_level === 'HIGH')?.count || 0;
  const medCount  = rd.find(r => r.risk_level === 'MEDIUM')?.count || 0;
  const lowCount  = rd.find(r => r.risk_level === 'LOW')?.count || 0;

  document.getElementById('anomalies-summary-kpis').innerHTML = `
    <div class="kpi-grid" style="grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom:16px">
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Flagged Outliers</span></div>
        <div class="kpi-value">${ac.flagged_count || 0}</div>
        <div class="kpi-sub">${matchingCount} matching current filter</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">High-Risk Records</span></div>
        <div class="kpi-value">${highCount}</div>
        <div class="kpi-sub">Composite score 60–79</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Moderate-Risk Records</span></div>
        <div class="kpi-value">${medCount}</div>
        <div class="kpi-sub">Composite score 40–59</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Low-Risk Records</span></div>
        <div class="kpi-value">${lowCount}</div>
        <div class="kpi-sub">Composite score 0–39</div>
      </div>
    </div>`;
}

function renderAnomalyChart(records) {
  document.getElementById('anomaly-chart-wrap').innerHTML = `
    <div class="card" style="margin-bottom:16px">
      <div class="card-header">
        <div>
          <div class="card-title">Anomaly Score Distribution</div>
          <div class="card-subtitle">Distribution of Isolation Forest scores (0–100) for displayed records</div>
        </div>
      </div>
      <div class="card-body">
        <div class="chart-container" style="height:210px"><canvas id="chart-anomaly-dist"></canvas></div>
      </div>
    </div>`;
  requestAnimationFrame(() => drawAnomalyScoreChart('chart-anomaly-dist', records));
}

function renderAnomalyTable(records) {
  const container = document.getElementById('anomalies-table-container');

  if (!records.length) {
    showEmpty('anomalies-table-container', 'No anomalous records match the current filter criteria.');
    return;
  }

  const rows = records.map(r => `
    <tr class="clickable" tabindex="0" data-id="${escapeHtml(r.id)}">
      <td class="primary">${escapeHtml(r.mp_name)}</td>
      <td>${escapeHtml(r.constituency)}, ${escapeHtml(r.state)}</td>
      <td class="num">${fmt(r.anomaly_score, 1)}</td>
      <td>${riskBadge(r.anomaly_level)}</td>
      <td>${riskBadge(r.risk_level)}</td>
      <td>Isolation Forest</td>
      <td style="max-width:280px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(r.anomaly_explanation || '—')}</td>
      <td class="num">
        <button class="btn btn-outline btn-sm">Details</button>
      </td>
    </tr>`).join('');

  container.innerHTML = `
    <div class="table-wrapper" style="border-radius:var(--radius-md) var(--radius-md) 0 0;">
      <table>
        <thead>
          <tr>
            <th>MP / Record</th>
            <th>Location</th>
            <th class="num">Score</th>
            <th>Anomaly Level</th>
            <th>Risk Class</th>
            <th>Method</th>
            <th>Primary Explanation</th>
            <th class="num">Action</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  container.querySelectorAll('tbody tr[data-id]').forEach(tr => {
    tr.addEventListener('click', () => openAnomalyDetail(tr.dataset.id));
    tr.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openAnomalyDetail(tr.dataset.id);
      }
    });
  });
}

function renderAnomalyPagination(p) {
  if (!p || p.total === 0) {
    document.getElementById('anomalies-pagination').innerHTML = '';
    return;
  }
  document.getElementById('anomalies-pagination').innerHTML = `
    <div class="pagination">
      <span class="tabular">${p.total} flagged records · Page ${p.page} of ${p.total_pages}</span>
      <div class="pagination-controls">
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} data-p="${p.page - 1}">Prev</button>
        <button class="page-btn active">${p.page}</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} data-p="${p.page + 1}">Next</button>
      </div>
    </div>`;

  document.querySelectorAll('#anomalies-pagination .page-btn[data-p]').forEach(btn => {
    btn.addEventListener('click', () => {
      anomalyState.page = Number(btn.dataset.p);
      loadAnomalies();
    });
  });
}

async function openAnomalyDetail(id) {
  document.getElementById('anomalies-filters-bar').style.display = 'none';
  document.getElementById('anomalies-pagination').style.display = 'none';
  document.getElementById('anomaly-chart-wrap').innerHTML = '';
  showSkeletons('anomalies-table-container', 5);

  try {
    const r = await fetchAnomaly(id);
    const reasons = (r.anomaly_explanation || '').split(';').map(s => s.trim()).filter(Boolean);

    document.getElementById('anomalies-table-container').innerHTML = `
      <div style="margin-bottom:16px">
        <button id="anom-back-btn" class="btn btn-outline btn-sm">
          <i data-lucide="arrow-left" class="icon icon-sm"></i>
          <span>Back to Anomaly List</span>
        </button>
      </div>

      <div class="card" style="margin-bottom:16px">
        <div class="card-body" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px">
          <div>
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px">
              Outlier Investigation · ID <span style="font-family:var(--font-mono)">${escapeHtml(r.id)}</span>
            </div>
            <h2 style="font-size:20px;font-weight:600;color:var(--text-primary)">${escapeHtml(r.mp_name)}</h2>
            <div style="font-size:13px;color:var(--text-secondary)">${escapeHtml(r.house)} · ${escapeHtml(r.constituency)} · ${escapeHtml(r.state)}</div>
          </div>
          <div style="display:flex;gap:24px;align-items:center">
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Anomaly Score</div>
              <div style="font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">${fmt(r.anomaly_score, 1)} / 100</div>
              ${riskBadge(r.anomaly_level)}
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Risk Score</div>
              <div style="font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">${fmt(r.risk_score, 1)} / 100</div>
              ${riskBadge(r.risk_level)}
            </div>
          </div>
        </div>
      </div>

      <div class="detail-grid">
        <div class="card">
          <div class="card-header"><div class="card-title">Observed Metrics</div></div>
          <div class="card-body">
            <div class="detail-row"><span class="detail-key">Allocated Amount</span><span class="detail-value">${fmtCrore(r.allocated_amount)}</span></div>
            <div class="detail-row"><span class="detail-key">Total Expenditure</span><span class="detail-value">${fmtCrore(r.total_expenditure)}</span></div>
            <div class="detail-row"><span class="detail-key">Unspent Balance</span><span class="detail-value">${fmtCrore(r.unspent_amount)}</span></div>
            <div class="detail-row"><span class="detail-key">Fund Utilization</span><span class="detail-value">${fmt(r.utilization_percentage)}%</span></div>
            <div class="detail-row"><span class="detail-key">Work Completion Rate</span><span class="detail-value">${fmt(r.completion_rate)}%</span></div>
            <div class="detail-row"><span class="detail-key">Payment Gap</span><span class="detail-value">${fmt(r.payment_gap_percentage)}%</span></div>
            <div class="detail-row"><span class="detail-key">Utilization–Completion Gap</span><span class="detail-value">${fmt(r.completion_utilization_gap)}%</span></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Contributing Indicators &amp; Explanation</div></div>
          <div class="card-body">
            <div class="detail-row" style="margin-bottom:10px">
              <span class="detail-key">Detection Method</span>
              <span class="detail-value">Isolation Forest + Peer Median Comparison</span>
            </div>
            <ul class="explanation-list">
              ${reasons.map(e => `<li>${escapeHtml(e)}</li>`).join('') || '<li>Unusual multivariate combination of implementation indicators.</li>'}
            </ul>
            <div class="notice-banner notice-warning" style="margin-top:12px;margin-bottom:0">
              <i data-lucide="shield-alert" class="icon icon-sm"></i>
              <div>Statistical anomalies do not establish fraud or misconduct; verify against official sanction and expenditure records.</div>
            </div>
          </div>
        </div>
      </div>`;

    document.getElementById('anom-back-btn')?.addEventListener('click', () => {
      document.getElementById('anomalies-filters-bar').style.display = 'flex';
      document.getElementById('anomalies-pagination').style.display = '';
      loadAnomalies();
    });
    renderIcons();
  } catch (err) {
    showError('anomalies-table-container', err.message);
  }
}
