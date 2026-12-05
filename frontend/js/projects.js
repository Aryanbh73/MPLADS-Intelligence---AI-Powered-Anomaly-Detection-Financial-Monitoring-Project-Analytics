/**
 * MPLADS Intelligence & Monitoring Platform
 * projects.js — Work Explorer & Record Detail Dossier
 */

import { fetchProjects, fetchProject, fetchFilters } from './api.js';
import { showSkeletons, showError, showEmpty, fmt, fmtCrore, riskBadge, renderIcons, escapeHtml } from './app.js';

const state = {
  page: 1,
  pageSize: 25,
  search: '',
  stateFilter: '',
  house: '',
  riskLevel: '',
  sortBy: 'risk_score',
  sortDir: 'desc',
};

let filtersLoaded = false;
let initialized = false;
let searchTimer = null;

export async function initProjects(force = false) {
  if (!initialized) {
    initialized = true;
    wireControls();
  }

  if (!filtersLoaded) {
    await loadFilterOptions();
    filtersLoaded = true;
  }

  document.getElementById('projects-filters-bar').style.display = 'flex';
  document.getElementById('projects-pagination').style.display = '';
  if (force || !document.getElementById('projects-table-container').innerHTML.trim()) {
    await loadProjects();
  }
}

export async function openProjectById(id) {
  if (!initialized) {
    initialized = true;
    wireControls();
  }
  document.getElementById('projects-filters-bar').style.display = 'none';
  document.getElementById('projects-pagination').style.display = 'none';
  showSkeletons('projects-table-container', 5);
  try {
    const record = await fetchProject(id);
    renderDetail(record);
    renderIcons();
  } catch (err) {
    showError('projects-table-container', err.message);
  }
}

function wireControls() {
  const searchEl = document.getElementById('proj-search');
  const stateEl  = document.getElementById('proj-filter-state');
  const houseEl  = document.getElementById('proj-filter-house');
  const riskEl   = document.getElementById('proj-filter-risk');
  const clearEl  = document.getElementById('proj-clear-btn');

  searchEl?.addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = e.target.value.trim();
      state.page = 1;
      loadProjects();
    }, 300);
  });

  stateEl?.addEventListener('change', e => {
    state.stateFilter = e.target.value;
    state.page = 1;
    loadProjects();
  });

  houseEl?.addEventListener('change', e => {
    state.house = e.target.value;
    state.page = 1;
    loadProjects();
  });

  riskEl?.addEventListener('change', e => {
    state.riskLevel = e.target.value;
    state.page = 1;
    loadProjects();
  });

  clearEl?.addEventListener('click', () => {
    if (searchEl) searchEl.value = '';
    if (stateEl)  stateEl.value = '';
    if (houseEl)  houseEl.value = '';
    if (riskEl)   riskEl.value = '';
    state.search = '';
    state.stateFilter = '';
    state.house = '';
    state.riskLevel = '';
    state.page = 1;
    loadProjects();
  });
}

async function loadFilterOptions() {
  try {
    const filters = await fetchFilters();
    const stateSelect = document.getElementById('proj-filter-state');
    const houseSelect = document.getElementById('proj-filter-house');

    filters.states.forEach(s => {
      stateSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`);
    });
    filters.houses.forEach(h => {
      houseSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(h)}">${escapeHtml(h)}</option>`);
    });
  } catch (err) {
    console.warn('Could not load filters:', err.message);
  }
}

async function loadProjects() {
  showSkeletons('projects-table-container', 8);
  document.getElementById('projects-pagination').innerHTML = '';

  const params = {
    page:      state.page,
    page_size: state.pageSize,
    sort_by:   state.sortBy,
    sort_dir:  state.sortDir,
  };
  if (state.search)      params.search     = state.search;
  if (state.stateFilter) params.state      = state.stateFilter;
  if (state.house)       params.house      = state.house;
  if (state.riskLevel)   params.risk_level = state.riskLevel;

  try {
    const data = await fetchProjects(params);
    renderTable(data.records || []);
    renderPagination(data.pagination);
    renderIcons();
  } catch (err) {
    showError('projects-table-container', err.message);
  }
}

function renderTable(records) {
  const container = document.getElementById('projects-table-container');

  if (!records.length) {
    showEmpty('projects-table-container', 'No records match the selected filters.');
    return;
  }

  const rows = records.map(r => `
    <tr class="clickable" tabindex="0" data-id="${escapeHtml(r.id)}">
      <td class="primary">${escapeHtml(r.mp_name)}</td>
      <td>${escapeHtml(r.house)}</td>
      <td>${escapeHtml(r.state)}</td>
      <td>${escapeHtml(r.constituency)}</td>
      <td class="num">${fmtCrore(r.allocated_amount)}</td>
      <td class="num">${fmt(r.utilization_percentage)}%</td>
      <td class="num">${fmt(r.completion_rate)}%</td>
      <td class="num">${fmt(r.risk_score, 1)}</td>
      <td>${riskBadge(r.risk_level)}</td>
    </tr>`).join('');

  const sortArrow = col => {
    if (state.sortBy !== col) return '';
    return state.sortDir === 'desc' ? ' ↓' : ' ↑';
  };

  container.innerHTML = `
    <div class="table-wrapper" style="border-radius:var(--radius-md) var(--radius-md) 0 0;">
      <table>
        <thead>
          <tr>
            <th data-col="mp_name">MP Name${sortArrow('mp_name')}</th>
            <th>House</th>
            <th data-col="state">State${sortArrow('state')}</th>
            <th data-col="constituency">Constituency${sortArrow('constituency')}</th>
            <th class="num" data-col="allocated_amount">Allocated${sortArrow('allocated_amount')}</th>
            <th class="num" data-col="utilization_percentage">Utilization${sortArrow('utilization_percentage')}</th>
            <th class="num" data-col="completion_rate">Completion${sortArrow('completion_rate')}</th>
            <th class="num" data-col="risk_score">Risk Score${sortArrow('risk_score')}</th>
            <th>Classification</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  container.querySelectorAll('th[data-col]').forEach(th => {
    if (th.dataset.col === state.sortBy) th.classList.add('sorted');
    th.addEventListener('click', () => {
      if (state.sortBy === th.dataset.col) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortBy = th.dataset.col;
        state.sortDir = 'desc';
      }
      state.page = 1;
      loadProjects();
    });
  });

  container.querySelectorAll('tbody tr[data-id]').forEach(tr => {
    tr.addEventListener('click', () => openProjectById(tr.dataset.id));
    tr.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProjectById(tr.dataset.id);
      }
    });
  });
}

function renderPagination(p) {
  if (!p || p.total === 0) {
    document.getElementById('projects-pagination').innerHTML = '';
    return;
  }
  const start = (p.page - 1) * state.pageSize + 1;
  const end   = Math.min(p.page * state.pageSize, p.total);

  document.getElementById('projects-pagination').innerHTML = `
    <div class="pagination">
      <span class="tabular">Showing ${start}–${end} of ${p.total.toLocaleString()} records</span>
      <div class="pagination-controls">
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} data-p="1">First</button>
        <button class="page-btn" ${p.page <= 1 ? 'disabled' : ''} data-p="${p.page - 1}">Prev</button>
        <button class="page-btn active">${p.page} / ${p.total_pages}</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} data-p="${p.page + 1}">Next</button>
        <button class="page-btn" ${p.page >= p.total_pages ? 'disabled' : ''} data-p="${p.total_pages}">Last</button>
      </div>
    </div>`;

  document.querySelectorAll('#projects-pagination .page-btn[data-p]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.page = Number(btn.dataset.p);
      loadProjects();
    });
  });
}

function renderDetail(r) {
  const reasons = (r.risk_reasons || '').split(';').map(s => s.trim()).filter(Boolean);
  const explanations = (r.anomaly_explanation || '').split(';').map(s => s.trim()).filter(Boolean);

  const barColor = level => ({
    LOW: 'var(--success)',
    MEDIUM: 'var(--warning)',
    HIGH: '#D96B27',
    CRITICAL: 'var(--danger)',
  }[level] || 'var(--slate-600)');

  const cColor = barColor(r.risk_level);

  const scoreRow = (label, val, max) => {
    const pct = Math.min(100, Math.max(0, ((val || 0) / max) * 100));
    return `
      <div class="score-bar-wrap">
        <div class="score-bar-label"><span>${label}</span><span>${fmt(val, 1)} / ${max}</span></div>
        <div class="score-bar"><div class="score-bar-fill" style="width:${pct}%;background:${cColor}"></div></div>
      </div>`;
  };

  document.getElementById('projects-table-container').innerHTML = `
    <div style="margin-bottom:16px">
      <button id="proj-back-btn" class="btn btn-outline btn-sm">
        <i data-lucide="arrow-left" class="icon icon-sm"></i>
        <span>Back to Work Explorer</span>
      </button>
    </div>

    <div class="card" style="margin-bottom:16px">
      <div class="card-body" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px">
        <div>
          <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px">
            Record ID: <span style="font-family:var(--font-mono)">${escapeHtml(r.id)}</span>
          </div>
          <h2 style="font-size:20px;font-weight:600;color:var(--text-primary)">${escapeHtml(r.mp_name)}</h2>
          <div style="font-size:13px;color:var(--text-secondary);margin-top:2px">
            ${escapeHtml(r.house)} · ${escapeHtml(r.constituency)} · ${escapeHtml(r.state)}
          </div>
        </div>
        <div style="display:flex;gap:24px;align-items:center">
          <div style="text-align:right">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Composite Risk</div>
            <div style="font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">${fmt(r.risk_score, 1)} <span style="font-size:12px;color:var(--text-muted)">/ 100</span></div>
            ${riskBadge(r.risk_level)}
          </div>
          <div style="text-align:right">
            <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase">Anomaly Score</div>
            <div style="font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">${fmt(r.anomaly_score, 1)} <span style="font-size:12px;color:var(--text-muted)">/ 100</span></div>
            ${riskBadge(r.anomaly_level)}
          </div>
        </div>
      </div>
    </div>

    <div class="detail-grid">
      <div class="card">
        <div class="card-header"><div class="card-title">Financial Information</div></div>
        <div class="card-body">
          <div class="detail-row"><span class="detail-key">Allocated Amount</span><span class="detail-value">${fmtCrore(r.allocated_amount)}</span></div>
          <div class="detail-row"><span class="detail-key">Total Expenditure</span><span class="detail-value">${fmtCrore(r.total_expenditure)}</span></div>
          <div class="detail-row"><span class="detail-key">Unspent Balance</span><span class="detail-value">${fmtCrore(r.unspent_amount)}</span></div>
          <div class="detail-row"><span class="detail-key">Completed Works Value</span><span class="detail-value">${fmtCrore(r.completed_works_value)}</span></div>
          <div class="detail-row"><span class="detail-key">In-Progress Payments</span><span class="detail-value">${fmtCrore(r.in_progress_payment)}</span></div>
          <div class="detail-row"><span class="detail-key">Payment Gap</span><span class="detail-value">${fmt(r.payment_gap_percentage)}%</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Implementation &amp; Geographic Scope</div></div>
        <div class="card-body">
          <div class="detail-row"><span class="detail-key">State / UT</span><span class="detail-value">${escapeHtml(r.state)}</span></div>
          <div class="detail-row"><span class="detail-key">Constituency</span><span class="detail-value">${escapeHtml(r.constituency)}</span></div>
          <div class="detail-row"><span class="detail-key">Recommended Works</span><span class="detail-value">${r.recommended_works_count ?? '—'}</span></div>
          <div class="detail-row"><span class="detail-key">Completed Works</span><span class="detail-value">${r.completed_works_count ?? '—'}</span></div>
          <div class="detail-row"><span class="detail-key">Pending Works</span><span class="detail-value">${r.pending_works ?? '—'}</span></div>
          <div class="detail-row"><span class="detail-key">Fund Utilization / Completion</span><span class="detail-value">${fmt(r.utilization_percentage)}% / ${fmt(r.completion_rate)}%</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Risk Score Decomposition</div></div>
        <div class="card-body">
          ${scoreRow('Fund Utilization Risk', r.financial_risk_component, 25)}
          ${scoreRow('Work Completion Risk', r.completion_risk_component, 25)}
          ${scoreRow('Payment Gap Risk', r.payment_risk_component, 20)}
          ${scoreRow('Utilization–Completion Mismatch', r.mismatch_risk_component, 15)}
          ${scoreRow('Isolation Forest Contribution', r.ai_risk_component, 15)}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Anomaly &amp; Risk Explanation</div></div>
        <div class="card-body">
          <div class="detail-row" style="margin-bottom:10px">
            <span class="detail-key">Isolation Forest Flag</span>
            <span class="detail-value">${r.anomaly_prediction === -1 ? 'Flagged Outlier (-1)' : 'Within Normal Range (1)'}</span>
          </div>
          <ul class="explanation-list">
            ${[...new Set([...reasons, ...explanations])].map(item => `<li>${escapeHtml(item)}</li>`).join('') || '<li>No major risk indicators detected.</li>'}
          </ul>
          <div class="notice-banner notice-warning" style="margin-top:12px;margin-bottom:0">
            <i data-lucide="info" class="icon icon-sm"></i>
            <div>Source: <code>api.empoweredindian.in</code> (MP-level summary). Scores reflect statistical deviation, not proof of irregularity.</div>
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('proj-back-btn')?.addEventListener('click', () => {
    document.getElementById('projects-filters-bar').style.display = 'flex';
    document.getElementById('projects-pagination').style.display = '';
    loadProjects();
  });
}
