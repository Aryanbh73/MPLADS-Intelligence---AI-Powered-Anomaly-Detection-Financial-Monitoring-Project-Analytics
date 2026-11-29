/**
 * MPLADS Intelligence & Monitoring Platform
 * projects.js — MP Records Explorer page
 */

import { fetchProjects, fetchProject, fetchFilters, exportCSV } from './api.js';
import { showLoading, showError, showEmpty, fmt, fmtCrore, riskBadge } from './app.js';

// State
let state = {
  page: 1, pageSize: 25,
  search: '', stateFilter: '', house: '', riskLevel: '',
  sortBy: 'risk_score', sortDir: 'desc',
  totalPages: 1, total: 0,
};

let filtersLoaded = false;
let projectsPageInitialised = false;

export async function initProjects() {
  if (projectsPageInitialised) return;
  projectsPageInitialised = true;

  if (!filtersLoaded) {
    await loadFilterOptions();
    filtersLoaded = true;
  }
  await loadProjects();
}

async function loadFilterOptions() {
  try {
    const filters = await fetchFilters();
    const stateSelect = document.getElementById('proj-filter-state');
    const houseSelect = document.getElementById('proj-filter-house');

    filters.states.forEach(s => {
      stateSelect.insertAdjacentHTML('beforeend', `<option value="${s}">${s}</option>`);
    });
    filters.houses.forEach(h => {
      houseSelect.insertAdjacentHTML('beforeend', `<option value="${h}">${h}</option>`);
    });
  } catch (err) {
    console.warn('Could not load filters:', err.message);
  }
}

async function loadProjects() {
  showLoading('projects-table-container');

  const params = {
    page:       state.page,
    page_size:  state.pageSize,
    sort_by:    state.sortBy,
    sort_dir:   state.sortDir,
  };
  if (state.search)      params.search     = state.search;
  if (state.stateFilter) params.state      = state.stateFilter;
  if (state.house)       params.house      = state.house;
  if (state.riskLevel)   params.risk_level = state.riskLevel;

  try {
    const data = await fetchProjects(params);
    state.totalPages = data.pagination.total_pages;
    state.total      = data.pagination.total;
    renderTable(data.records);
    renderPagination(data.pagination);
  } catch (err) {
    showError('projects-table-container', err.message);
  }
}

function renderTable(records) {
  const container = document.getElementById('projects-table-container');

  if (!records.length) {
    showEmpty('projects-table-container', 'No records match the current filters.');
    return;
  }

  const rows = records.map(r => `
    <tr data-id="${r.id}" onclick="window._openProject('${r.id}')">
      <td class="primary">${r.mp_name}</td>
      <td>${r.house === 'Lok Sabha' ? '🏛️ Lok Sabha' : '🏦 Rajya Sabha'}</td>
      <td>${r.state}</td>
      <td>${r.constituency}</td>
      <td>${fmtCrore(r.allocated_amount)}</td>
      <td>${fmt(r.utilization_percentage)}%</td>
      <td>${fmt(r.completion_rate)}%</td>
      <td>${fmt(r.risk_score, 1)}</td>
      <td>${riskBadge(r.risk_level)}</td>
    </tr>`).join('');

  container.innerHTML = `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th data-col="mp_name">MP Name</th>
            <th>House</th>
            <th data-col="state">State</th>
            <th data-col="constituency">Constituency</th>
            <th data-col="allocated_amount">Allocated</th>
            <th data-col="utilization_percentage">Utilization</th>
            <th data-col="completion_rate">Completion</th>
            <th data-col="risk_score">Risk Score</th>
            <th>Level</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  // Sortable columns
  container.querySelectorAll('th[data-col]').forEach(th => {
    if (th.dataset.col === state.sortBy) th.classList.add('sorted');
    th.addEventListener('click', () => {
      if (state.sortBy === th.dataset.col) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortBy  = th.dataset.col;
        state.sortDir = 'desc';
      }
      state.page = 1;
      loadProjects();
    });
  });
}

function renderPagination(p) {
  const info = `Showing ${(p.page - 1) * state.pageSize + 1}–${Math.min(p.page * state.pageSize, p.total)} of ${p.total.toLocaleString()} records`;

  document.getElementById('projects-pagination').innerHTML = `
    <div class="pagination">
      <span>${info}</span>
      <div class="pagination-controls">
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} onclick="window._projPage(1)">«</button>
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} onclick="window._projPage(${p.page - 1})">‹</button>
        <button class="page-btn active">${p.page}</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} onclick="window._projPage(${p.page + 1})">›</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} onclick="window._projPage(${p.total_pages})">»</button>
      </div>
    </div>`;
}

// ----------------------------------------------------------------
// Wired from HTML via global window refs
// ----------------------------------------------------------------
window._projPage = (page) => {
  state.page = page;
  loadProjects();
};

window._openProject = async (id) => {
  showLoading('projects-table-container');
  try {
    const record = await fetchProject(id);
    renderDetail(record);
  } catch (err) {
    showError('projects-table-container', err.message);
  }
};

window._backToProjects = () => {
  document.getElementById('projects-pagination').style.display = '';
  loadProjects();
};

function renderDetail(r) {
  document.getElementById('projects-pagination').style.display = 'none';

  const riskColor = {
    LOW:'#059669', MEDIUM:'#d97706', HIGH:'#ea580c', CRITICAL:'#dc2626'
  }[r.risk_level] || '#718096';

  const reasons = (r.risk_reasons || '').split(';').filter(Boolean);
  const explanations = (r.anomaly_explanation || '').split(';').filter(Boolean);

  document.getElementById('projects-table-container').innerHTML = `
    <button class="back-btn" onclick="window._backToProjects()">← Back to records</button>

    <div class="page-header">
      <div class="page-title">${r.mp_name}</div>
      <div class="page-subtitle">${r.house} · ${r.constituency} · ${r.state}</div>
    </div>

    <div class="detail-grid">
      <!-- Financial Summary -->
      <div class="card"><div class="card-body">
        <div class="detail-section-title">Financial Summary</div>
        <div class="detail-row"><span class="detail-key">Allocated Amount</span><span class="detail-value">${fmtCrore(r.allocated_amount)}</span></div>
        <div class="detail-row"><span class="detail-key">Total Expenditure</span><span class="detail-value">${fmtCrore(r.total_expenditure)}</span></div>
        <div class="detail-row"><span class="detail-key">Unspent Amount</span><span class="detail-value">${fmtCrore(r.unspent_amount)}</span></div>
        <div class="detail-row"><span class="detail-key">In-Progress Payments</span><span class="detail-value">${fmtCrore(r.in_progress_payment)}</span></div>
        <div class="detail-row"><span class="detail-key">Completed Works Value</span><span class="detail-value">${fmtCrore(r.completed_works_value)}</span></div>
        <div class="detail-row"><span class="detail-key">Payment Gap %</span><span class="detail-value">${fmt(r.payment_gap_percentage)}%</span></div>
      </div></div>

      <!-- Implementation Status -->
      <div class="card"><div class="card-body">
        <div class="detail-section-title">Implementation Status</div>
        <div class="detail-row"><span class="detail-key">Recommended Works</span><span class="detail-value">${r.recommended_works_count ?? '—'}</span></div>
        <div class="detail-row"><span class="detail-key">Completed Works</span><span class="detail-value">${r.completed_works_count ?? '—'}</span></div>
        <div class="detail-row"><span class="detail-key">Pending Works</span><span class="detail-value">${r.pending_works ?? '—'}</span></div>
        <div class="detail-row"><span class="detail-key">Completion Rate</span><span class="detail-value">${fmt(r.completion_rate)}%</span></div>
        <div class="detail-row"><span class="detail-key">Fund Utilization</span><span class="detail-value">${fmt(r.utilization_percentage)}%</span></div>
      </div></div>

      <!-- Risk Score -->
      <div class="card"><div class="card-body">
        <div class="detail-section-title">Composite Risk Score</div>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
          <div style="font-size:2.2rem;font-weight:800;color:${riskColor}">${fmt(r.risk_score, 1)}</div>
          <div>${riskBadge(r.risk_level)}<br><span style="font-size:.78rem;color:var(--text-muted)">out of 100</span></div>
        </div>
        <div class="score-bar-wrap">
          <div class="score-bar-label"><span>Financial Risk</span><span>${fmt(r.financial_risk_component, 1)} / 25</span></div>
          ${scoreBarHtml(r.financial_risk_component, 25, riskColor)}
        </div>
        <div class="score-bar-wrap">
          <div class="score-bar-label"><span>Completion Risk</span><span>${fmt(r.completion_risk_component, 1)} / 25</span></div>
          ${scoreBarHtml(r.completion_risk_component, 25, riskColor)}
        </div>
        <div class="score-bar-wrap">
          <div class="score-bar-label"><span>Payment Gap Risk</span><span>${fmt(r.payment_risk_component, 1)} / 20</span></div>
          ${scoreBarHtml(r.payment_risk_component, 20, riskColor)}
        </div>
        <div class="score-bar-wrap">
          <div class="score-bar-label"><span>Utilization-Completion Mismatch</span><span>${fmt(r.mismatch_risk_component, 1)} / 15</span></div>
          ${scoreBarHtml(r.mismatch_risk_component, 15, riskColor)}
        </div>
        <div class="score-bar-wrap">
          <div class="score-bar-label"><span>AI Anomaly Component</span><span>${fmt(r.ai_risk_component, 1)} / 15</span></div>
          ${scoreBarHtml(r.ai_risk_component, 15, riskColor)}
        </div>
        ${reasons.length ? `
          <div class="detail-section-title" style="margin-top:14px">Risk Indicators</div>
          ${reasons.map(rr => `<span class="reason-pill">⚠ ${rr.trim()}</span>`).join('')}
        ` : ''}
      </div></div>

      <!-- Anomaly Explanation -->
      <div class="card"><div class="card-body">
        <div class="detail-section-title">Anomaly Analysis</div>
        <div class="detail-row"><span class="detail-key">Anomaly Score</span><span class="detail-value">${fmt(r.anomaly_score, 1)} / 100</span></div>
        <div class="detail-row"><span class="detail-key">Anomaly Level</span><span class="detail-value">${riskBadge(r.anomaly_level)}</span></div>
        <div class="detail-row"><span class="detail-key">Model Flag</span><span class="detail-value">${r.anomaly_prediction === -1 ? '🚩 Flagged' : '✅ Normal'}</span></div>
        ${explanations.length ? `
          <div style="margin-top:12px">
            <div class="detail-section-title">Explanation</div>
            <div class="explanation-box">${explanations.map(e => '• ' + e.trim()).join('<br>')}</div>
          </div>
        ` : ''}
        <div class="disclaimer-box" style="margin-top:14px">
          ⚠️ <strong>Important:</strong> An anomaly score does not indicate fraud or wrongdoing. It identifies statistical patterns that differ from typical records and may warrant further administrative review.
        </div>
      </div></div>
    </div>`;
}

function scoreBarHtml(score, max, color) {
  const pct = Math.min(100, ((score || 0) / max) * 100);
  return `<div class="score-bar"><div class="score-bar-fill" style="width:${pct}%;background:${color}"></div></div>`;
}


// ----------------------------------------------------------------
// Called from index.html when filters change
// ----------------------------------------------------------------
window._projApplyFilters = (stateVal, houseVal, riskVal, searchVal) => {
  state.stateFilter = stateVal;
  state.house       = houseVal;
  state.riskLevel   = riskVal;
  state.search      = searchVal;
  state.page = 1;
  loadProjects();
};
