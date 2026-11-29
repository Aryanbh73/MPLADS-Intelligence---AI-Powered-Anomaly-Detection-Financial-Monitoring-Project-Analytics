# MPLADS Intelligence & Monitoring Platform — Project Status

**Inspection Date:** 2026-11-29  
**Inspector:** Automated workspace scan  
**Status:** Initial inspection complete

---

## 1. Repository Overview

| Property | Value |
|---|---|
| Root directory | `D:\SIH-Project` |
| Git initialized | ✅ Yes |
| README.md | ⚠️ Empty (0 bytes) |
| .gitignore | ✅ Exists (minimal — only `~$*.xlsx`) |
| .env.example | ⚠️ Empty (0 bytes) |

---

## 2. Existing Folder Structure

```
D:\SIH-Project\
├── AI\
│   ├── anomaly_detection\
│   │   ├── isolation_forest.py     ✅ COMPLETE
│   │   └── explain_anomalies.py    ✅ COMPLETE
│   └── risk_scoring\
│       ├── risk_engine.py          ✅ COMPLETE (v1 — superseded)
│       ├── risk_engine_v2.py       ✅ COMPLETE (active MVP version)
│       └── VERSION.md              ✅ EXISTS
├── assets\                         (empty)
├── configs\                        (empty)
├── data\
│   ├── raw\
│   │   ├── mps_raw.json            ✅ EXISTS — 774 records
│   │   └── mps_raw.xlsx            ✅ EXISTS
│   ├── processed\
│   │   ├── mps_clean.xlsx          ✅ EXISTS
│   │   ├── mps_features.xlsx       ✅ EXISTS
│   │   ├── mps_ai_ready.xlsx       ✅ EXISTS
│   │   ├── mps_anomaly_results.xlsx ✅ EXISTS
│   │   ├── mps_explained_results.xlsx ✅ EXISTS
│   │   ├── mps_risk_results.xlsx   ✅ EXISTS (v1)
│   │   └── mps_risk_results_v2.xlsx ✅ EXISTS (active)
│   ├── sample\                     (empty placeholder)
│   └── validation\
│       ├── completed_over_recommended.xlsx ✅ EXISTS
│       ├── missing_numeric_rows.xlsx       ✅ EXISTS
│       ├── negative_payment_gap.xlsx       ✅ EXISTS
│       ├── negative_pending_works.xlsx     ✅ EXISTS
│       └── pending_mismatch.xlsx           ✅ EXISTS
├── deployment\                     (empty)
├── docs\
│   ├── API.md                      ⚠️ Empty
│   ├── ARCHITECTURE.md             ⚠️ Empty
│   ├── DATABASE.md                 ⚠️ Empty
│   ├── DEMO.md                     ⚠️ Empty
│   ├── DEPLOYMENT.md               ⚠️ Empty
│   ├── ML.md                       ⚠️ Empty
│   ├── PROJECT_OVERVIEW.md         ⚠️ Empty
│   ├── TESTING.md                  ⚠️ Empty
│   └── risk_scoring.md             ✅ EXISTS (3734 bytes, documented)
├── logs\                           (empty)
├── models\                         (empty)
├── notebooks\                      (empty)
├── scripts\
│   ├── fetch_mps.py                ✅ EXISTS
│   ├── analyze_mps.py              ✅ EXISTS
│   ├── inspect_mps.py              ✅ EXISTS
│   ├── inspect_dataset.py          ✅ EXISTS
│   ├── clean_mps_data.py           ✅ EXISTS
│   ├── validate_mps_data.py        ✅ EXISTS
│   ├── feature_engineering.py      ✅ EXISTS
│   ├── prepare_ai_dataset.py       ✅ EXISTS
│   └── investigate_validation_issues.py ✅ EXISTS
├── src\
│   ├── backend\                    (empty — no Flask app yet)
│   ├── frontend\                   (empty — no HTML yet)
│   ├── common\                     (empty)
│   └── ml\                         (empty)
└── tests\                          (empty)
```

---

## 3. Data Status

### 3.1 Raw Data

| File | Records | Source | Status |
|---|---|---|---|
| `data/raw/mps_raw.json` | **774 MP records** | `api.empoweredindian.in` | ✅ Downloaded |
| `data/raw/mps_raw.xlsx` | 774 rows | Converted from JSON | ✅ Exists |

**Data granularity:** MP/constituency-level summary data only. Not individual project/work level.

### 3.2 Actual API Fields (Verified 2026-11-29)

```
id, mpName, house, state, constituency,
allocatedAmount, totalExpenditure, totalRecommendedAmount,
utilizationPercentage, recommendationUtilizationPercentage,
expenditurePercentage, utilizationDefinition,
completedWorksCount, recommendedWorksCount, completionRate,
pendingWorks, unspentAmount, unpaidBalance,
completedWorksValue, totalCompletedAmount,
inProgressPayments, paymentGapPercentage
```

**Note:** Two fields exist in the live API that may not be in the raw file:
- `totalRecommendedAmount`
- `recommendationUtilizationPercentage`
- `expenditurePercentage`
- `utilizationDefinition`
- `unpaidBalance`

These should be re-fetched and the raw file updated.

### 3.3 Processed Data Pipeline — Completion

| Step | Script | Output | Status |
|---|---|---|---|
| Fetch raw data | `scripts/fetch_mps.py` | `data/raw/mps_raw.json` | ✅ Done |
| Inspect raw data | `scripts/inspect_mps.py` | Console output | ✅ Done |
| Convert/clean | `scripts/clean_mps_data.py` | `data/processed/mps_clean.xlsx` | ✅ Done |
| Validate | `scripts/validate_mps_data.py` | Console output | ✅ Done |
| Investigate issues | `scripts/investigate_validation_issues.py` | `data/validation/*.xlsx` | ✅ Done |
| Feature engineering | `scripts/feature_engineering.py` | `data/processed/mps_features.xlsx` | ✅ Done |
| AI dataset prep | `scripts/prepare_ai_dataset.py` | `data/processed/mps_ai_ready.xlsx` | ✅ Done |
| Isolation Forest | `AI/anomaly_detection/isolation_forest.py` | `data/processed/mps_anomaly_results.xlsx` | ✅ Done |
| Anomaly explanation | `AI/anomaly_detection/explain_anomalies.py` | `data/processed/mps_explained_results.xlsx` | ✅ Done |
| Risk scoring v2 | `AI/risk_scoring/risk_engine_v2.py` | `data/processed/mps_risk_results_v2.xlsx` | ✅ Done |

---

## 4. API Discovery Results

### 4.1 Confirmed Endpoint

| Property | Value |
|---|---|
| URL | `https://api.empoweredindian.in/api/summary/mps?page=1&limit=800` |
| Method | GET |
| Auth required | No |
| Response format | JSON |
| Total records | 774 |
| Total pages | 1 (all data on single page) |
| Cached | Yes (`cache_timestamp: 2026-08-31T16:21:02.406Z`) |
| HTTP status | 200 OK |

### 4.2 Additional Endpoints Probed (All Returned 404)

- `https://api.empoweredindian.in/api/summary/works`
- `https://api.empoweredindian.in/api/works`
- `https://api.empoweredindian.in/api/projects`
- `https://api.empoweredindian.in/api/mps`

**Conclusion:** Only the MP-summary endpoint is currently accessible. No project-level or works-level API endpoint has been discovered.

---

## 5. Data Availability Matrix

| Data Field | Available? | Source | Notes |
|---|---|---|---|
| MP name (`mpName`) | ✅ Yes | API | String field |
| House (`house`) | ✅ Yes | API | Lok Sabha / Rajya Sabha |
| State (`state`) | ✅ Yes | API | 36 unique values |
| Constituency (`constituency`) | ✅ Yes | API | String field |
| Record ID (`id`) | ✅ Yes | API | MongoDB-style ObjectID |
| Allocated amount | ✅ Yes | API | Numeric, in Indian Rupees |
| Total expenditure | ✅ Yes | API | Numeric |
| Total recommended amount | ✅ Yes | API | (May not be in existing raw file) |
| Utilization percentage | ✅ Yes | API | Computed field |
| Completion rate | ✅ Yes | API | Computed field |
| Completed works count | ✅ Yes | API | Integer |
| Recommended works count | ✅ Yes | API | Integer |
| Pending works count | ✅ Yes | API | Integer (can be negative — data issue) |
| Unspent amount | ✅ Yes | API | Numeric |
| Unpaid balance | ✅ Yes | API | (May not be in existing raw file) |
| Completed works value | ✅ Yes | API | Numeric |
| In-progress payments | ✅ Yes | API | Numeric |
| Payment gap percentage | ✅ Yes | API | Numeric |
| Project ID | ❌ Not available | — | Only MP-level, not project-level |
| Project start date | ❌ Not available | — | Not in MP-summary API |
| Project completion date | ❌ Not available | — | Not in MP-summary API |
| Contractor name | ❌ Not available | — | Not in any discovered endpoint |
| Implementing agency | ❌ Not available | — | Not in any discovered endpoint |
| GPS coordinates | ❌ Not available | — | Not in any discovered endpoint |
| Work category | ❌ Not available | — | Not in MP-summary API |
| Sanction order details | ❌ Not available | — | Not in any discovered endpoint |

---

## 6. Known Data Quality Issues

Identified during validation:

1. **Negative `pendingWorks` values** — Some records show `pendingWorks < 0`, meaning `completedWorksCount > recommendedWorksCount`. This is a data anomaly in the source API.
2. **Pending calculation mismatch** — `pendingWorks` does not always equal `recommendedWorksCount - completedWorksCount`.
3. **Negative `paymentGapPercentage`** — At least one record has a negative payment gap, which may indicate a data inconsistency.
4. **Cache age** — API data is cached from 2026-08-31. The data may not reflect the most current state.

---

## 7. What Is Complete

| Item | Status |
|---|---|
| Data download (`mps_raw.json`) | ✅ Done |
| Raw data inspection | ✅ Done |
| Data cleaning | ✅ Done |
| Data validation | ✅ Done |
| Feature engineering | ✅ Done |
| Isolation Forest anomaly detection | ✅ Done |
| Anomaly explanation engine | ✅ Done |
| Risk scoring v2 | ✅ Done |
| Risk methodology documentation | ✅ Done |

---

## 8. What Is Missing / Not Started

| Item | Status | Priority |
|---|---|---|
| Flask backend / REST API | ❌ Not started | 🔴 High |
| SQLite database | ❌ Not started | 🔴 High |
| Database import scripts | ❌ Not started | 🔴 High |
| Frontend HTML/CSS/JS | ❌ Not started | 🔴 High |
| Dashboard page | ❌ Not started | 🔴 High |
| Project explorer page | ❌ Not started | 🔴 High |
| Anomaly explorer page | ❌ Not started | 🔴 High |
| Analytics page | ❌ Not started | 🔴 High |
| Map/geographical page | ❌ Not started | 🟡 Medium |
| About/methodology page | ❌ Not started | 🟡 Medium |
| Report generation (CSV export) | ❌ Not started | 🟡 Medium |
| requirements.txt | ❌ Not started | 🔴 High |
| README.md content | ❌ Not started | 🟡 Medium |
| Test suite | ❌ Not started | 🟡 Medium |

---

## 9. What Needs Fixing

1. **`scripts/fetch_mps.py`** — Missing: timestamp in filename, record count logging, error handling for timeouts, detection of new fields (`totalRecommendedAmount`, `unpaidBalance`, etc.).
2. **`scripts/clean_mps_data.py`** — Reads from `mps_raw.xlsx` instead of `mps_raw.json`. Should read JSON directly to avoid a manual Excel conversion step.
3. **Data directory structure** — Does not match the target architecture (`data/raw`, `data/processed`, `data/sample`, `data/data_dictionary`). Currently missing `data/data_dictionary`.
4. **`AI/` directory naming** — The target architecture uses `ai/` (lowercase). Currently `AI/` (uppercase). On Windows this is not a problem; on Linux it would be. Consider standardizing.
5. **Missing `requirements.txt`** — No package dependency file exists.
6. **Empty doc files** — Most `.md` files in `docs/` are empty placeholders.

---

## 10. What Should Not Be Changed

- `data/raw/mps_raw.json` — Do not overwrite. Preserve the original download.
- `AI/anomaly_detection/isolation_forest.py` — Working ML model. Do not modify without testing.
- `AI/anomaly_detection/explain_anomalies.py` — Working explanation engine.
- `AI/risk_scoring/risk_engine_v2.py` — Frozen MVP version. Do not modify without testing.
- `data/processed/mps_risk_results_v2.xlsx` — Final ML output. Do not delete.

---

## 11. Next Recommended Actions

1. Create `requirements.txt`.
2. Create the Flask backend with REST API endpoints.
3. Set up the SQLite database and import the risk results.
4. Build the frontend HTML/CSS/JS.
5. Connect frontend to backend via REST API.
6. Implement report export.
7. Write tests.
8. Complete documentation.
