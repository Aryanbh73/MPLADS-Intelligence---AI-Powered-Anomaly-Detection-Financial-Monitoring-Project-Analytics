/**
 * MPLADS Intelligence & Monitoring Platform
 * geo.js — State-level Geographic Analytics (Leaflet.js)
 */

import { fetchFinancialAnalytics } from './api.js';
import { showSkeletons, showError, fmt, fmtCrore, renderIcons, escapeHtml } from './app.js';

let geoLoaded = false;
let mapInstance = null;
let stateLayers = {};

const STATE_COORDS = {
  'Andhra Pradesh': [15.9129, 79.7400],
  'Arunachal Pradesh': [28.2180, 94.7278],
  'Assam': [26.2006, 92.9376],
  'Bihar': [25.0961, 85.3131],
  'Chhattisgarh': [21.2787, 81.8661],
  'Goa': [15.2993, 74.1240],
  'Gujarat': [22.2587, 71.1924],
  'Haryana': [29.0588, 76.0856],
  'Himachal Pradesh': [31.1048, 77.1734],
  'Jharkhand': [23.6102, 85.2799],
  'Karnataka': [15.3173, 75.7139],
  'Kerala': [10.8505, 76.2711],
  'Madhya Pradesh': [22.9734, 78.6569],
  'Maharashtra': [19.7515, 75.7139],
  'Manipur': [24.6637, 93.9063],
  'Meghalaya': [25.4670, 91.3662],
  'Mizoram': [23.1645, 92.9376],
  'Nagaland': [26.1584, 94.5624],
  'Odisha': [20.9517, 85.0985],
  'Punjab': [31.1471, 75.3412],
  'Rajasthan': [27.0238, 74.2179],
  'Sikkim': [27.5330, 88.5122],
  'Tamil Nadu': [11.1271, 78.6569],
  'Telangana': [18.1124, 79.0193],
  'Tripura': [23.9408, 91.9882],
  'Uttar Pradesh': [26.8467, 80.9462],
  'Uttarakhand': [30.0668, 79.0193],
  'West Bengal': [22.9868, 87.8550],
  'Delhi': [28.7041, 77.1025],
  'NCT of Delhi': [28.7041, 77.1025],
  'Jammu and Kashmir': [33.7782, 76.5762],
  'Jammu & Kashmir': [33.7782, 76.5762],
  'Ladakh': [34.1526, 77.5771],
  'Puducherry': [11.9416, 79.8083],
  'Chandigarh': [30.7333, 76.7794],
  'Andaman and Nicobar Islands': [11.7401, 92.6586],
  'Andaman & Nicobar Islands': [11.7401, 92.6586],
  'Dadra and Nagar Haveli and Daman and Diu': [20.1809, 73.0169],
  'Lakshadweep': [10.5667, 72.6417],
};

function getUtilColor(util) {
  if (util >= 75) return '#21865B';
  if (util >= 50) return '#D69A32';
  if (util >= 25) return '#D96B27';
  return '#C94C4C';
}

export async function initGeo(force = false) {
  if (geoLoaded && !force) {
    if (mapInstance) setTimeout(() => mapInstance.invalidateSize(), 80);
    return;
  }
  geoLoaded = true;
  await loadGeo();
}

async function loadGeo() {
  showSkeletons('geo-content', 4);
  try {
    const financial = await fetchFinancialAnalytics();
    renderGeo(financial.state_summary || []);
    renderIcons();
  } catch (err) {
    showError('geo-content', err.message);
  }
}

function renderGeo(states) {
  const options = states
    .filter(s => STATE_COORDS[s.state])
    .map(s => `<option value="${escapeHtml(s.state)}">${escapeHtml(s.state)}</option>`)
    .join('');

  document.getElementById('geo-content').innerHTML = `
    <div class="notice-banner notice-info">
      <i data-lucide="map" class="icon"></i>
      <div>
        <strong>Geographic Granularity:</strong> Individual project coordinates are not provided in the source API. This map displays verified <strong>State/UT aggregate summaries</strong> anchored to state reference coordinates.
      </div>
    </div>

    <div class="filters-bar">
      <div class="filter-group">
        <label class="filter-label" for="geo-state-select">Focus State / UT</label>
        <select id="geo-state-select">
          <option value="">All India Overview</option>
          ${options}
        </select>
      </div>
      <div style="margin-left:auto;display:flex;gap:14px;font-size:12px;color:var(--text-secondary);flex-wrap:wrap">
        <span><span style="color:#21865B">●</span> ≥ 75% Util</span>
        <span><span style="color:#D69A32">●</span> 50–74%</span>
        <span><span style="color:#D96B27">●</span> 25–49%</span>
        <span><span style="color:#C94C4C">●</span> &lt; 25%</span>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">State-Wise Utilization &amp; Allocation Map</div>
          <div class="card-subtitle">Circle size scales with MP count; color indicates average fund utilization</div>
        </div>
      </div>
      <div class="card-body" style="padding:0">
        <div id="india-map" style="height:500px;width:100%;"></div>
      </div>
    </div>`;

  document.getElementById('geo-state-select')?.addEventListener('change', e => {
    const val = e.target.value;
    if (!mapInstance) return;
    if (!val) {
      mapInstance.setView([22.5, 79.0], 5);
    } else if (STATE_COORDS[val]) {
      mapInstance.setView(STATE_COORDS[val], 7);
      stateLayers[val]?.openPopup();
    }
  });

  requestAnimationFrame(() => {
    if (typeof L === 'undefined') {
      document.getElementById('india-map').innerHTML =
        '<div class="state-container"><div class="state-title">Map library unavailable</div><div class="state-desc">Leaflet.js could not be loaded.</div></div>';
      return;
    }

    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }
    stateLayers = {};

    mapInstance = L.map('india-map').setView([22.5, 79.0], 5);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 10,
      minZoom: 4,
    }).addTo(mapInstance);

    states.forEach(s => {
      const coords = STATE_COORDS[s.state];
      if (!coords) return;

      const color = getUtilColor(s.avg_utilization || 0);
      const radius = Math.max(7, Math.min(24, Math.sqrt(s.mp_count || 1) * 3.1));

      const circle = L.circleMarker(coords, {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.65,
        weight: 1.5,
      }).addTo(mapInstance);

      circle.bindPopup(`
        <div style="min-width:190px;font-family:Inter,sans-serif;font-size:12.5px;line-height:1.5;color:#172334">
          <div style="font-weight:600;font-size:13.5px;margin-bottom:4px;border-bottom:1px solid #E3E8EF;padding-bottom:4px">${escapeHtml(s.state)}</div>
          <div>MP Records: <strong>${s.mp_count}</strong></div>
          <div>Allocated: <strong>${fmtCrore(s.total_allocated)}</strong></div>
          <div>Expenditure: <strong>${fmtCrore(s.total_expenditure)}</strong></div>
          <div>Avg Utilization: <strong>${fmt(s.avg_utilization)}%</strong></div>
          <div>Avg Completion: <strong>${fmt(s.avg_completion_rate)}%</strong></div>
        </div>
      `);
      stateLayers[s.state] = circle;
    });
  });
}
