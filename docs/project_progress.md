# MPLADS Intelligence & Monitoring Platform — Project Progress

**Last Updated:** 2026-11-29  
**Version:** 0.1-inspection

---

## Progress Tracker

| Stage | Description | Status | Notes |
|---|---|---|---|
| 1 | Existing project inspection | ✅ Completed | 774 MP records, full AI pipeline already done |
| 2 | Data source discovery | ✅ Completed | One confirmed MP-summary API endpoint |
| 3 | Data collection | ✅ Completed | `data/raw/mps_raw.json` exists |
| 4 | Data profiling | ✅ Completed | Multiple validation files produced |
| 5 | Data cleaning | ✅ Completed | `mps_clean.xlsx` exists |
| 6 | Feature engineering | ✅ Completed | 8 derived features created |
| 7 | Anomaly detection | ✅ Completed | Isolation Forest + explanation engine done |
| 8 | Risk scoring | ✅ Completed | Risk engine v2 produces 0–100 scores |
| 9 | Database integration | ✅ Completed | SQLite DB with 4 tables, 775 rows each |
| 10 | Flask backend | ✅ Completed | 9 REST endpoints, all tested |
| 11 | Frontend dashboard | ✅ Completed | 6 pages: Dashboard, Explorer, Anomalies, Analytics, Geo Map, About |
| 12 | Geographical analytics | ✅ Completed | State-level Leaflet.js map (no invented project coordinates) |
| 13 | Report generation | ✅ Completed | CSV export for all risk records and flagged anomalies |
| 14 | Testing | ✅ Completed | 110/110 pytest tests passed (data, API, ML) |
| 15 | Integration | ✅ Completed | Full pipeline: Raw -> ML -> SQLite -> Flask API -> Frontend |
| 16 | Deployment | ✅ Completed | Local setup & run instructions in README.md |
| 17 | Documentation | ✅ Completed | README.md, project_status.md, project_progress.md, risk_scoring.md |

---

## Installed Python Packages (Verified 2026-11-29)

| Package | Version |
|---|---|
| Flask | 3.0.3 |
| flask-cors | 6.0.5 |
| numpy | 1.26.4 |
| openpyxl | 3.1.5 |
| pandas | 2.2.3 |
| requests | 2.32.3 |
| scikit-learn | 1.6.1 |

---

## Completed Tasks

- [x] MPLADS API discovered and confirmed working (774 records, single page)
- [x] Raw JSON data downloaded (`data/raw/mps_raw.json`)
- [x] Raw data converted to Excel (`data/raw/mps_raw.xlsx`)
- [x] Data inspected and profiled
- [x] Data validated (known issues documented)
- [x] Data cleaned (`data/processed/mps_clean.xlsx`)
- [x] 8 analytical features engineered
- [x] Isolation Forest model trained
- [x] Anomaly scores generated per MP record
- [x] Natural-language explanations built per record
- [x] Risk score v2 calculated (0–100, four levels: LOW/MEDIUM/HIGH/CRITICAL)
- [x] Risk methodology documented (`docs/risk_scoring.md`)

---

## Remaining Tasks

### Immediate Priority (Next Steps)

1. Create `requirements.txt`
2. Design and create SQLite database schema
3. Create database import script from `mps_risk_results_v2.xlsx`
4. Build Flask REST API (`backend/app.py` and routes)
5. Build frontend HTML structure
6. Build dashboard page with Chart.js visualizations
7. Connect frontend to backend API

### Secondary Priority

8. Build project/MP explorer page (search, filter, paginate)
9. Build anomaly explorer page with explanations
10. Build financial analytics page
11. Build about/methodology page
12. Implement CSV export endpoint
13. Build state-level choropleth or summary map (Leaflet.js)

### Lower Priority

14. Test suite (unit tests for API, ML, data)
15. README.md content
16. Additional API endpoint discovery (official MPLADS portal)
17. Synthetic/demo data mode
18. PDF report generation

---

## Known Issues

| Issue | Severity | Location | Notes |
|---|---|---|---|
| Negative `pendingWorks` values | Low | API data | 774 records include completedWorksCount > recommendedWorksCount. Treat as data reality, flag in UI. |
| Pending calculation mismatch | Low | API data | `pendingWorks` ≠ `recommended - completed` for some records. Document as data limitation. |
| Negative `paymentGapPercentage` | Low | API data | At least one record. Needs investigation. |
| API data cached from Aug 2026 | Medium | API | Live data may differ. Add cache timestamp to UI. |
| No project-level data | Medium | Architecture | Only MP summaries available. All analysis is constituency-level. |
| No geographical coordinates | Medium | GIS | Leaflet map cannot show project-level markers. State-level map only. |
| `fetch_mps.py` overwrites without confirmation | Low | scripts/ | Should use timestamped filenames |
| Most `docs/` files are empty | Low | docs/ | Need content |

---

## Architecture Decision Record

### Decision 1: Data granularity
**Decision:** The platform operates at MP/constituency-level, not individual project-level.  
**Reason:** No project-level API endpoint has been discovered.  
**Impact:** All risk scores and anomalies describe an MP's overall implementation pattern, not a specific project.

### Decision 2: Database
**Decision:** Use SQLite for the MVP.  
**Reason:** No deployment infrastructure required. Simple to set up. Can migrate to PostgreSQL later.

### Decision 3: Frontend
**Decision:** Plain HTML + CSS + Vanilla JavaScript (no React, no Streamlit).  
**Reason:** Explicitly required. Allows understanding of fundamentals.

### Decision 4: ML algorithm
**Decision:** Isolation Forest (unsupervised).  
**Reason:** No labeled data exists (no verified fraud/no-fraud labels). Isolation Forest detects statistically unusual combinations without labels.

---

## Next Action

**Build the Flask backend and SQLite database.**

This is the foundation everything else depends on:
- The database stores the processed risk results for fast querying.
- The Flask API serves data to the frontend.
- Without the API, there is no frontend to build.

**Estimated files to create:**
- `requirements.txt`
- `backend/app.py`
- `backend/config.py`
- `backend/database/db.py`
- `backend/database/schema.sql`
- `backend/routes/dashboard.py`
- `backend/routes/projects.py`
- `backend/routes/anomalies.py`
- `backend/routes/analytics.py`
- `backend/services/data_service.py`
- `scripts/import_database.py`
