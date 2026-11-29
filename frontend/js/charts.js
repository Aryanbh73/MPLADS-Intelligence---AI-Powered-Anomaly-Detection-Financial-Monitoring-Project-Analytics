/**
 * MPLADS Intelligence & Monitoring Platform
 * charts.js — Chart.js helper functions
 *
 * All charts are created here and stored in a registry so they
 * can be destroyed before being re-drawn (avoids canvas conflicts).
 */

const chartRegistry = {};

function destroyIfExists(id) {
  if (chartRegistry[id]) {
    chartRegistry[id].destroy();
    delete chartRegistry[id];
  }
}

/** Colour palette */
const PALETTE = {
  blue:   '#2563eb',
  green:  '#059669',
  yellow: '#d97706',
  red:    '#dc2626',
  orange: '#ea580c',
  purple: '#7c3aed',
  cyan:   '#0891b2',
  pink:   '#db2777',
};

const RISK_COLORS = {
  LOW:      '#059669',
  MEDIUM:   '#d97706',
  HIGH:     '#ea580c',
  CRITICAL: '#dc2626',
};

// ----------------------------------------------------------------
// Allocation vs Expenditure Bar Chart
// ----------------------------------------------------------------
export function drawAllocVsExp(canvasId, stateSummary) {
  destroyIfExists(canvasId);

  // Show top 15 states by allocation
  const top = [...stateSummary]
    .sort((a, b) => b.total_allocated - a.total_allocated)
    .slice(0, 15);

  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: top.map(r => r.state),
      datasets: [
        {
          label: 'Allocated (₹ Cr)',
          data: top.map(r => +(r.total_allocated / 1e7).toFixed(2)),
          backgroundColor: 'rgba(37,99,235,.75)',
          borderRadius: 4,
        },
        {
          label: 'Expenditure (₹ Cr)',
          data: top.map(r => +(r.total_expenditure / 1e7).toFixed(2)),
          backgroundColor: 'rgba(5,150,105,.75)',
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { ticks: { maxRotation: 45, font: { size: 11 } } },
        y: { ticks: { callback: v => '₹' + v + 'Cr' } },
      },
    },
  });
}

// ----------------------------------------------------------------
// Utilization Bands Doughnut Chart
// ----------------------------------------------------------------
export function drawUtilizationDoughnut(canvasId, bands) {
  destroyIfExists(canvasId);
  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: bands.map(b => b.band),
      datasets: [{
        data: bands.map(b => b.count),
        backgroundColor: [PALETTE.red, PALETTE.orange, PALETTE.yellow, PALETTE.green, PALETTE.blue],
        borderWidth: 2,
        borderColor: '#fff',
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'right', labels: { font: { size: 12 } } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} MPs` } },
      },
      cutout: '62%',
    },
  });
}

// ----------------------------------------------------------------
// Risk Level Distribution Bar
// ----------------------------------------------------------------
export function drawRiskDistribution(canvasId, levelDist) {
  destroyIfExists(canvasId);
  const order = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const sorted = order
    .map(l => levelDist.find(r => r.risk_level === l))
    .filter(Boolean);

  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sorted.map(r => r.risk_level),
      datasets: [{
        label: 'MP Records',
        data: sorted.map(r => r.count),
        backgroundColor: sorted.map(r => RISK_COLORS[r.risk_level] + 'cc'),
        borderColor:     sorted.map(r => RISK_COLORS[r.risk_level]),
        borderWidth: 1,
        borderRadius: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 50 } } },
    },
  });
}

// ----------------------------------------------------------------
// Anomaly Score Histogram (scatter / bar)
// ----------------------------------------------------------------
export function drawAnomalyScoreChart(canvasId, records) {
  destroyIfExists(canvasId);

  // Bucket scores into 10-point ranges
  const buckets = Array(10).fill(0);
  records.forEach(r => {
    const idx = Math.min(Math.floor((r.anomaly_score || 0) / 10), 9);
    buckets[idx]++;
  });

  const labels = ['0-10','10-20','20-30','30-40','40-50','50-60','60-70','70-80','80-90','90-100'];
  const bgColors = labels.map((_, i) => {
    if (i >= 8) return RISK_COLORS.CRITICAL + 'cc';
    if (i >= 6) return RISK_COLORS.HIGH + 'cc';
    if (i >= 4) return RISK_COLORS.MEDIUM + 'cc';
    return RISK_COLORS.LOW + 'cc';
  });

  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'MP Records',
        data: buckets,
        backgroundColor: bgColors,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { title: { display: true, text: 'Anomaly Score Range' } },
        y: { beginAtZero: true, title: { display: true, text: 'Count' } },
      },
    },
  });
}

// ----------------------------------------------------------------
// State Utilization Horizontal Bar
// ----------------------------------------------------------------
export function drawStateUtilization(canvasId, stateSummary) {
  destroyIfExists(canvasId);

  const top = [...stateSummary]
    .sort((a, b) => a.avg_utilization - b.avg_utilization)
    .slice(0, 20);

  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: top.map(r => r.state),
      datasets: [{
        label: 'Avg Utilization %',
        data: top.map(r => +r.avg_utilization.toFixed(1)),
        backgroundColor: top.map(r =>
          r.avg_utilization < 50 ? RISK_COLORS.HIGH + 'cc'
          : r.avg_utilization < 75 ? RISK_COLORS.MEDIUM + 'cc'
          : RISK_COLORS.LOW + 'cc'
        ),
        borderRadius: 4,
      }],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          min: 0, max: 110,
          ticks: { callback: v => v + '%' },
          title: { display: true, text: 'Average Utilization %' },
        },
      },
    },
  });
}

// ----------------------------------------------------------------
// Risk Component Radar
// ----------------------------------------------------------------
export function drawRiskComponentRadar(canvasId, componentAvgs) {
  destroyIfExists(canvasId);
  if (!componentAvgs) return;

  const ctx = document.getElementById(canvasId).getContext('2d');
  chartRegistry[canvasId] = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Financial\n(max 25)', 'Completion\n(max 25)', 'Payment Gap\n(max 20)', 'Mismatch\n(max 15)', 'AI Score\n(max 15)'],
      datasets: [{
        label: 'Average Score',
        data: [
          componentAvgs.avg_financial,
          componentAvgs.avg_completion,
          componentAvgs.avg_payment,
          componentAvgs.avg_mismatch,
          componentAvgs.avg_ai,
        ],
        backgroundColor: 'rgba(37,99,235,.15)',
        borderColor: PALETTE.blue,
        pointBackgroundColor: PALETTE.blue,
        borderWidth: 2,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          beginAtZero: true,
          ticks: { stepSize: 5 },
          suggestedMax: 25,
        },
      },
    },
  });
}
