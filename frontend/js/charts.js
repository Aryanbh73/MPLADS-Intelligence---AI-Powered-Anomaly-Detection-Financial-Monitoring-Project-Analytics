/**
 * MPLADS Intelligence & Monitoring Platform
 * charts.js — Institutional Chart.js visualizations
 * Restrained palette · Tabular tooltips · Clean gridlines
 */

const chartRegistry = {};

function destroyIfExists(id) {
  if (chartRegistry[id]) {
    chartRegistry[id].destroy();
    delete chartRegistry[id];
  }
}

const COLORS = {
  navy:    '#14263D',
  slate:   '#36516F',
  teal:    '#138A83',
  success: '#21865B',
  warning: '#D69A32',
  danger:  '#C94C4C',
  neutral: '#8B98A8',
  grid:    '#E3E8EF',
  text:    '#68778A',
};

const RISK_COLORS = {
  LOW:      '#21865B',
  MEDIUM:   '#D69A32',
  HIGH:     '#D96B27',
  CRITICAL: '#C94C4C',
};

const BASE_FONT = {
  family: "'Inter', 'IBM Plex Sans', sans-serif",
  size: 11,
};

function baseOptions(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 150 },
    plugins: {
      legend: {
        labels: {
          color: COLORS.text,
          font: BASE_FONT,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: COLORS.navy,
        titleFont: { ...BASE_FONT, weight: '600' },
        bodyFont: BASE_FONT,
        padding: 10,
        cornerRadius: 6,
      },
      ...(extra.plugins || {}),
    },
    ...extra,
  };
}

// ----------------------------------------------------------------
// Allocation vs Expenditure (Top 12 States)
// ----------------------------------------------------------------
export function drawAllocVsExp(canvasId, stateSummary) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !stateSummary?.length) return;

  const top = [...stateSummary]
    .sort((a, b) => b.total_allocated - a.total_allocated)
    .slice(0, 12);

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'bar',
    data: {
      labels: top.map(r => r.state),
      datasets: [
        {
          label: 'Allocated (₹ Cr)',
          data: top.map(r => +(r.total_allocated / 1e7).toFixed(2)),
          backgroundColor: COLORS.navy,
          borderRadius: 3,
        },
        {
          label: 'Expenditure (₹ Cr)',
          data: top.map(r => +(r.total_expenditure / 1e7).toFixed(2)),
          backgroundColor: COLORS.teal,
          borderRadius: 3,
        },
      ],
    },
    options: baseOptions({
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: COLORS.text, font: BASE_FONT, maxRotation: 40 },
        },
        y: {
          grid: { color: COLORS.grid },
          ticks: { color: COLORS.text, font: BASE_FONT, callback: v => '₹' + v + 'Cr' },
        },
      },
    }),
  });
}

// ----------------------------------------------------------------
// Utilization Bands Doughnut
// ----------------------------------------------------------------
export function drawUtilizationDoughnut(canvasId, bands) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !bands?.length) return;

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: bands.map(b => b.band),
      datasets: [{
        data: bands.map(b => b.count),
        backgroundColor: [COLORS.danger, '#D96B27', COLORS.warning, COLORS.success, COLORS.teal],
        borderWidth: 2,
        borderColor: '#FFFFFF',
      }],
    },
    options: baseOptions({
      cutout: '66%',
      plugins: {
        legend: {
          position: 'right',
          labels: { color: COLORS.text, font: BASE_FONT, boxWidth: 10, padding: 14 },
        },
        tooltip: {
          backgroundColor: COLORS.navy,
          callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} MPs` },
        },
      },
    }),
  });
}

// ----------------------------------------------------------------
// Risk Level Distribution Bar
// ----------------------------------------------------------------
export function drawRiskDistribution(canvasId, levelDist) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !levelDist?.length) return;

  const order = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const sorted = order
    .map(l => levelDist.find(r => r.risk_level === l))
    .filter(Boolean);

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'bar',
    data: {
      labels: sorted.map(r => r.risk_level),
      datasets: [{
        label: 'MP Records',
        data: sorted.map(r => r.count),
        backgroundColor: sorted.map(r => RISK_COLORS[r.risk_level]),
        borderRadius: 4,
        barThickness: 36,
      }],
    },
    options: baseOptions({
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: COLORS.text, font: BASE_FONT } },
        y: { beginAtZero: true, grid: { color: COLORS.grid }, ticks: { color: COLORS.text, font: BASE_FONT } },
      },
    }),
  });
}

// ----------------------------------------------------------------
// State Average Utilization (Lowest 15 States)
// ----------------------------------------------------------------
export function drawStateUtilization(canvasId, stateSummary) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !stateSummary?.length) return;

  const lowest = [...stateSummary]
    .sort((a, b) => a.avg_utilization - b.avg_utilization)
    .slice(0, 15);

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'bar',
    data: {
      labels: lowest.map(r => r.state),
      datasets: [{
        label: 'Avg Utilization %',
        data: lowest.map(r => +r.avg_utilization.toFixed(1)),
        backgroundColor: lowest.map(r =>
          r.avg_utilization < 50 ? COLORS.danger
          : r.avg_utilization < 75 ? COLORS.warning
          : COLORS.teal
        ),
        borderRadius: 3,
      }],
    },
    options: baseOptions({
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: {
          min: 0,
          max: 110,
          grid: { color: COLORS.grid },
          ticks: { color: COLORS.text, font: BASE_FONT, callback: v => v + '%' },
        },
        y: { grid: { display: false }, ticks: { color: COLORS.text, font: BASE_FONT } },
      },
    }),
  });
}

// ----------------------------------------------------------------
// Anomaly Score Histogram
// ----------------------------------------------------------------
export function drawAnomalyScoreChart(canvasId, records) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !records?.length) return;

  const buckets = Array(10).fill(0);
  records.forEach(r => {
    const idx = Math.min(Math.floor((r.anomaly_score || 0) / 10), 9);
    buckets[idx]++;
  });

  const labels = ['0–10','10–20','20–30','30–40','40–50','50–60','60–70','70–80','80–90','90–100'];
  const bgColors = labels.map((_, i) =>
    i >= 8 ? COLORS.danger : i >= 6 ? '#D96B27' : i >= 4 ? COLORS.warning : COLORS.slate
  );

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Flagged Records', data: buckets, backgroundColor: bgColors, borderRadius: 3 }],
    },
    options: baseOptions({
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: COLORS.text, font: BASE_FONT } },
        y: { beginAtZero: true, grid: { color: COLORS.grid }, ticks: { color: COLORS.text, font: BASE_FONT } },
      },
    }),
  });
}

// ----------------------------------------------------------------
// Risk Component Radar
// ----------------------------------------------------------------
export function drawRiskComponentRadar(canvasId, componentAvgs) {
  destroyIfExists(canvasId);
  const el = document.getElementById(canvasId);
  if (!el || !componentAvgs) return;

  chartRegistry[canvasId] = new Chart(el.getContext('2d'), {
    type: 'radar',
    data: {
      labels: ['Financial (/25)', 'Completion (/25)', 'Payment Gap (/20)', 'Mismatch (/15)', 'AI Score (/15)'],
      datasets: [{
        label: 'Mean Component Score',
        data: [
          componentAvgs.avg_financial,
          componentAvgs.avg_completion,
          componentAvgs.avg_payment,
          componentAvgs.avg_mismatch,
          componentAvgs.avg_ai,
        ],
        backgroundColor: 'rgba(19, 138, 131, 0.14)',
        borderColor: COLORS.teal,
        pointBackgroundColor: COLORS.navy,
        borderWidth: 2,
      }],
    },
    options: baseOptions({
      scales: {
        r: {
          beginAtZero: true,
          suggestedMax: 25,
          grid: { color: COLORS.grid },
          pointLabels: { color: COLORS.text, font: BASE_FONT },
          ticks: { stepSize: 5, backdropColor: 'transparent', color: COLORS.text, font: BASE_FONT },
        },
      },
    }),
  });
}
