/**
 * MPLADS Intelligence & Monitoring Platform
 * geo.js — State-level Geographical Analytics using Leaflet.js
 *
 * Note: Individual project/constituency coordinates are NOT available
 * in the source API. This page displays verified state/UT-level
 * aggregate summaries anchored to state reference coordinates.
 */

import { fetchFinancialAnalytics } from './api.js';
import { showLoading, showError, fmt, fmtCrore } from './app.js';

let geoLoaded = false;
let mapInstance = null;

// Standard reference coordinates (lat, lng) for Indian States & UTs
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
  if (util >= 75) return '#059669';
  if (util >= 50) return '#d97706';
  if (util >= 25) return '#ea580c';
  return '#dc2626';
}

export async function initGeo() {
  if (geoLoaded) {
    if (mapInstance) setTimeout(() => mapInstance.invalidateSize(), 100);
    return;
  }
  geoLoaded = true;
  await loadGeo();
}

async function loadGeo() {
  showLoading('geo-content');
  try {
    const financial = await fetchFinancialAnalytics();
    renderGeo(financial.state_summary || []);
  } catch (err) {
    showError('geo-content', err.message);
  }
}

function renderGeo(states) {
  document.getElementById('geo-content').innerHTML = `
    <div class="disclaimer-box" style="margin-bottom:16px">
      ℹ️ <strong>Geographical Granularity Notice:</strong> Individual project/work GPS coordinates are not provided by the source MPLADS API. This map shows <strong>verified State/UT-level aggregates</strong> (sized by MP count, colored by average fund utilization).
    </div>

    <div class="card" style="margin-bottom:20px">
      <div class="card-header">
        <div>
          <div class="card-title">State-Wise Fund Utilization Map</div>
          <div class="card-subtitle">Click any state circle for allocation, expenditure, and completion details</div>
        </div>
        <div style="display:flex;gap:12px;font-size:.78rem;align-items:center;flex-wrap:wrap">
          <span><strong style="color:#059669">●</strong> ≥75%</span>
          <span><strong style="color:#d97706">●</strong> 50–74%</span>
          <span><strong style="color:#ea580c">●</strong> 25–49%</span>
          <span><strong style="color:#dc2626">●</strong> &lt;25%</span>
        </div>
      </div>
      <div class="card-body" style="padding:0">
        <div id="india-map" style="height:480px;width:100%;"></div>
      </div>
    </div>
  `;

  setTimeout(() => {
    if (typeof L === 'undefined') {
      document.getElementById('india-map').innerHTML =
        '<div class="state-container"><p class="state-desc">Leaflet.js could not be loaded. Check internet connection.</p></div>';
      return;
    }

    if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }

    mapInstance = L.map('india-map').setView([22.5, 79.0], 5);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 10,
      minZoom: 4,
    }).addTo(mapInstance);

    states.forEach(s => {
      const coords = STATE_COORDS[s.state];
      if (!coords) return;

      const color = getUtilColor(s.avg_utilization || 0);
      const radius = Math.max(7, Math.min(26, Math.sqrt(s.mp_count || 1) * 3.2));

      const circle = L.circleMarker(coords, {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.65,
        weight: 2,
      }).addTo(mapInstance);

      circle.bindPopup(`
        <div style="min-width:190px;font-family:Inter,sans-serif;font-size:13px;line-height:1.5">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px;color:#1a2744">${s.state}</div>
          <div><strong>MPs:</strong> ${s.mp_count}</div>
          <div><strong>Allocated:</strong> ${fmtCrore(s.total_allocated)}</div>
          <div><strong>Expenditure:</strong> ${fmtCrore(s.total_expenditure)}</div>
          <div><strong>Avg Utilization:</strong> ${fmt(s.avg_utilization)}%</div>
          <div><strong>Avg Completion:</strong> ${fmt(s.avg_completion_rate)}%</div>
        </div>
      `);
    });
  }, 60);
}
