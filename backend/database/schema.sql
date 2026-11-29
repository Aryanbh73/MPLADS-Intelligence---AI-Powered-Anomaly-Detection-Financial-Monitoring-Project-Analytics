-- MPLADS Intelligence & Monitoring Platform
-- SQLite Database Schema
-- 
-- This schema stores MP-level MPLADS summary data,
-- computed anomaly scores, and risk results.
--
-- Data granularity: One row = one MP / constituency record.
-- This is NOT individual project-level data.

-- ============================================================
-- TABLE: mp_records
-- Core MP/constituency financial summary from the MPLADS API.
-- ============================================================
CREATE TABLE IF NOT EXISTS mp_records (
    id                      TEXT PRIMARY KEY,   -- MongoDB ObjectID from API
    mp_name                 TEXT NOT NULL,
    house                   TEXT,               -- 'Lok Sabha' or 'Rajya Sabha'
    state                   TEXT,
    constituency            TEXT,

    -- Financial fields (amounts in Indian Rupees)
    allocated_amount        REAL,
    total_expenditure       REAL,
    unspent_amount          REAL,
    completed_works_value   REAL,
    total_completed_amount  REAL,
    in_progress_payment     REAL,

    -- Percentage fields
    utilization_percentage         REAL,
    completion_rate                REAL,
    payment_gap_percentage         REAL,

    -- Work count fields
    recommended_works_count  REAL,
    completed_works_count    REAL,
    pending_works            REAL,

    -- Metadata
    data_source     TEXT DEFAULT 'api.empoweredindian.in',
    imported_at     TEXT DEFAULT (datetime('now'))
);

-- ============================================================
-- TABLE: mp_features
-- Derived analytical features computed during feature engineering.
-- ============================================================
CREATE TABLE IF NOT EXISTS mp_features (
    id                          TEXT PRIMARY KEY,
    unspent_ratio               REAL,
    pending_work_ratio          REAL,
    completed_work_ratio        REAL,
    expenditure_ratio           REAL,
    completion_utilization_gap  REAL,
    work_count_gap              INTEGER,
    payment_pressure            REAL,
    completed_value_ratio       REAL,

    FOREIGN KEY (id) REFERENCES mp_records(id)
);

-- ============================================================
-- TABLE: anomaly_results
-- Outputs from the Isolation Forest anomaly detection model.
-- ============================================================
CREATE TABLE IF NOT EXISTS anomaly_results (
    id                   TEXT PRIMARY KEY,
    anomaly_prediction   INTEGER,    -- 1 = normal, -1 = anomaly (Isolation Forest convention)
    raw_anomaly_score    REAL,       -- Raw decision_function output
    anomaly_score        REAL,       -- Normalised 0–100 scale (higher = more unusual)
    anomaly_level        TEXT,       -- LOW / MEDIUM / HIGH / CRITICAL
    anomaly_explanation  TEXT,       -- Natural-language explanation

    FOREIGN KEY (id) REFERENCES mp_records(id)
);

-- ============================================================
-- TABLE: risk_scores
-- Composite risk scores from the Risk Engine v2.
-- ============================================================
CREATE TABLE IF NOT EXISTS risk_scores (
    id                          TEXT PRIMARY KEY,

    -- Component scores (each contributes to the final score)
    financial_risk_component    REAL,   -- Max 25 pts — fund utilization
    completion_risk_component   REAL,   -- Max 25 pts — work completion
    payment_risk_component      REAL,   -- Max 20 pts — payment gap
    mismatch_risk_component     REAL,   -- Max 15 pts — utilization vs completion mismatch
    ai_risk_component           REAL,   -- Max 15 pts — Isolation Forest contribution

    -- Final score and classification
    risk_score                  REAL,   -- 0–100 composite score
    risk_level                  TEXT,   -- LOW / MEDIUM / HIGH / CRITICAL
    risk_reasons                TEXT,   -- Semicolon-separated human-readable reasons

    scored_at                   TEXT DEFAULT (datetime('now')),

    FOREIGN KEY (id) REFERENCES mp_records(id)
);

-- ============================================================
-- TABLE: data_sources
-- Records where data came from, when it was fetched, and its limitations.
-- ============================================================
CREATE TABLE IF NOT EXISTS data_sources (
    source_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name            TEXT NOT NULL,
    url             TEXT,
    endpoint        TEXT,
    record_count    INTEGER,
    fetched_at      TEXT,
    cache_timestamp TEXT,
    granularity     TEXT,   -- e.g. 'MP-level summary'
    limitations     TEXT,
    imported_at     TEXT DEFAULT (datetime('now'))
);

-- ============================================================
-- INDEXES for fast filtering in the frontend
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_mp_records_state       ON mp_records(state);
CREATE INDEX IF NOT EXISTS idx_mp_records_house       ON mp_records(house);
CREATE INDEX IF NOT EXISTS idx_risk_scores_level      ON risk_scores(risk_level);
CREATE INDEX IF NOT EXISTS idx_risk_scores_score      ON risk_scores(risk_score DESC);
CREATE INDEX IF NOT EXISTS idx_anomaly_level          ON anomaly_results(anomaly_level);
