# MPLADS Intelligence & Monitoring Platform

An educational full-stack data engineering, machine learning, and analytics web application for exploring and monitoring **MPLADS** (Members of Parliament Local Area Development Scheme) summary data.

> **Disclaimer:** This is an independent educational project. Anomaly scores and risk scores are statistical and heuristic indicators for administrative review — they do **not** prove or imply fraud, corruption, or wrongdoing.

---

## Architecture

```
MPLADS API (api.empoweredindian.in)
        │
        ▼
Data Cleaning & Validation  (scripts/, pandas)
        │
        ▼
Feature Engineering         (scripts/feature_engineering.py)
        │
        ▼
Isolation Forest + Risk v2  (AI/anomaly_detection/, AI/risk_scoring/)
        │
        ▼
SQLite Database             (data/mplads.db)
        │
        ▼
Flask REST API              (backend/app.py — port 5000)
        │
        ▼
HTML / CSS / Vanilla JS     (frontend/index.html — port 8080)
```

---

## Project Structure

- `backend/` — Flask REST API, SQLite database layer (`db.py`, `schema.sql`), and data service (`data_service.py`)
- `frontend/` — Vanilla HTML5, CSS3, ES6 JavaScript, and Chart.js dashboard
- `AI/` — Isolation Forest anomaly detection, explanation engine, and Risk Engine v2
- `scripts/` — Data fetching, cleaning, validation, feature engineering, and DB import scripts
- `data/` — Raw JSON/Excel, processed datasets, validation reports, and `mplads.db`
- `tests/` — Pytest suites for data quality (`test_data.py`), REST API (`test_api.py`), and ML/risk scoring (`test_ml.py`)
- `docs/` — Project status, progress tracker, and risk scoring methodology

---

## Setup & Running Locally

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Import data into SQLite

If `data/mplads.db` does not exist yet (or after re-running the ML pipeline):

```bash
python scripts/import_database.py
```

### 3. Start the Flask Backend

```bash
python backend/app.py
```

The API runs on `http://localhost:5000`. Verify with `http://localhost:5000/api/health`.

### 4. Start the Frontend

In a second terminal:

```bash
cd frontend
python -m http.server 8080
```

Open `http://localhost:8080` in your browser.

---

## Running Tests

With the Flask backend running on port `5000`:

```bash
python -m pytest tests/ -v
```

- `tests/test_data.py` — Validates raw JSON, processed Excel outputs, and SQLite database integrity
- `tests/test_api.py` — Validates all Flask REST endpoints, filtering, pagination, sorting, and CSV export
- `tests/test_ml.py` — Validates engineered features, Isolation Forest outputs, and Risk Engine v2 bounds

---

## Data Scope & Limitations

- **Granularity:** MP / constituency-level summary data only (775 rows in processed dataset; 774 unique MPs in raw API). Individual project/work-level records are not available from the discovered API.
- **Unavailable fields:** Project start/end dates, contractor names, implementing agencies, and GPS coordinates are not present in the source dataset.
- **Methodology:** See `docs/risk_scoring.md` and the **About & Methodology** page in the web UI.
