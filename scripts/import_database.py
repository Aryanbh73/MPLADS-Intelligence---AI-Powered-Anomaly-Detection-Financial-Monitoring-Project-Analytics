"""
MPLADS Intelligence & Monitoring Platform
Database Import Script

Purpose:
    Read the final ML output file (mps_risk_results_v2.xlsx) and
    load every record into the SQLite database.

This script:
1. Creates the database tables (safe to run multiple times).
2. Clears any existing data to avoid duplicates.
3. Imports all 774 records into the four tables:
     - mp_records
     - mp_features
     - anomaly_results
     - risk_scores
4. Logs a data-source metadata entry.
5. Prints a summary of what was imported.

Run from the project root:
    python scripts/import_database.py
"""

import sys
import math
from pathlib import Path
from datetime import datetime

# Make sure the backend package is on the path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

import pandas as pd
from database.db import init_db, execute_db, executemany_db, query_db
from config import Config


# ----------------------------------------------------------------
# Helper: replace NaN / inf with None so SQLite accepts the value
# ----------------------------------------------------------------
def safe(val):
    if val is None:
        return None
    try:
        if math.isnan(val) or math.isinf(val):
            return None
    except TypeError:
        pass
    return val


def main():
    print("=" * 60)
    print("MPLADS Database Import")
    print(f"Started: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print("=" * 60)

    # ----------------------------------------------------------
    # Step 1: Initialise the database (create tables if needed)
    # ----------------------------------------------------------
    print("\n[1/5] Initialising database...")
    init_db()

    # ----------------------------------------------------------
    # Step 2: Load the final ML results file
    # ----------------------------------------------------------
    print(f"\n[2/5] Loading risk results from:\n      {Config.RISK_RESULTS_PATH}")

    if not Config.RISK_RESULTS_PATH.exists():
        print("ERROR: Risk results file not found.")
        print("Please run the ML pipeline first:")
        print("  python AI/risk_scoring/risk_engine_v2.py")
        sys.exit(1)

    df = pd.read_excel(Config.RISK_RESULTS_PATH)
    print(f"      Loaded {len(df)} rows, {len(df.columns)} columns.")

    # ----------------------------------------------------------
    # Step 3: Clear existing data (avoid duplicate imports)
    # ----------------------------------------------------------
    print("\n[3/5] Clearing existing data...")
    for table in ["risk_scores", "anomaly_results", "mp_features", "mp_records"]:
        execute_db(f"DELETE FROM {table}")
        print(f"      Cleared: {table}")

    # ----------------------------------------------------------
    # Step 4: Insert rows into each table
    # ----------------------------------------------------------
    print(f"\n[4/5] Importing {len(df)} records...")

    # --- mp_records ---
    mp_rows = []
    for _, row in df.iterrows():
        mp_rows.append((
            str(row["id"]),
            str(row["mp_name"]),
            str(row["house"]),
            str(row["state"]),
            str(row["constituency"]),
            safe(row["allocated_amount"]),
            safe(row["total_expenditure"]),
            safe(row["unspent_amount"]),
            safe(row["completed_works_value"]),
            safe(row["total_completed_amount"]),
            safe(row["in_progress_payment"]),
            safe(row["utilization_percentage"]),
            safe(row["completion_rate"]),
            safe(row["payment_gap_percentage"]),
            safe(row["recommended_works_count"]),
            safe(row["completed_works_count"]),
            safe(row["pending_works"]),
        ))

    executemany_db("""
        INSERT INTO mp_records (
            id, mp_name, house, state, constituency,
            allocated_amount, total_expenditure, unspent_amount,
            completed_works_value, total_completed_amount, in_progress_payment,
            utilization_percentage, completion_rate, payment_gap_percentage,
            recommended_works_count, completed_works_count, pending_works
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    """, mp_rows)
    print(f"      Inserted {len(mp_rows)} rows into mp_records")

    # --- mp_features ---
    feature_rows = []
    for _, row in df.iterrows():
        feature_rows.append((
            str(row["id"]),
            safe(row["unspent_ratio"]),
            safe(row["pending_work_ratio"]),
            safe(row["completed_work_ratio"]),
            safe(row["expenditure_ratio"]),
            safe(row["completion_utilization_gap"]),
            int(row["work_count_gap"]) if not math.isnan(float(row["work_count_gap"])) else None,
            safe(row["payment_pressure"]),
            safe(row["completed_value_ratio"]),
        ))

    executemany_db("""
        INSERT INTO mp_features (
            id, unspent_ratio, pending_work_ratio, completed_work_ratio,
            expenditure_ratio, completion_utilization_gap, work_count_gap,
            payment_pressure, completed_value_ratio
        ) VALUES (?,?,?,?,?,?,?,?,?)
    """, feature_rows)
    print(f"      Inserted {len(feature_rows)} rows into mp_features")

    # --- anomaly_results ---
    anomaly_rows = []
    for _, row in df.iterrows():
        anomaly_rows.append((
            str(row["id"]),
            int(row["anomaly_prediction"]),
            safe(row["raw_anomaly_score"]),
            safe(row["anomaly_score"]),
            str(row["anomaly_level"]),
            str(row["anomaly_explanation"]),
        ))

    executemany_db("""
        INSERT INTO anomaly_results (
            id, anomaly_prediction, raw_anomaly_score,
            anomaly_score, anomaly_level, anomaly_explanation
        ) VALUES (?,?,?,?,?,?)
    """, anomaly_rows)
    print(f"      Inserted {len(anomaly_rows)} rows into anomaly_results")

    # --- risk_scores ---
    risk_rows = []
    for _, row in df.iterrows():
        risk_rows.append((
            str(row["id"]),
            safe(row["financial_risk_component"]),
            safe(row["completion_risk_component"]),
            safe(row["payment_risk_component"]),
            safe(row["mismatch_risk_component"]),
            safe(row["ai_risk_component"]),
            safe(row["risk_score_v2"]),
            str(row["risk_level_v2"]),
            str(row["risk_reasons_v2"]),
        ))

    executemany_db("""
        INSERT INTO risk_scores (
            id, financial_risk_component, completion_risk_component,
            payment_risk_component, mismatch_risk_component, ai_risk_component,
            risk_score, risk_level, risk_reasons
        ) VALUES (?,?,?,?,?,?,?,?,?)
    """, risk_rows)
    print(f"      Inserted {len(risk_rows)} rows into risk_scores")

    # --- data_sources metadata ---
    execute_db("DELETE FROM data_sources")
    execute_db("""
        INSERT INTO data_sources (
            name, url, endpoint, record_count,
            fetched_at, cache_timestamp, granularity, limitations
        ) VALUES (?,?,?,?,?,?,?,?)
    """, (
        "MPLADS MP Summary API",
        "https://api.empoweredindian.in",
        "/api/summary/mps?page=1&limit=800",
        len(df),
        "2026-09-04",
        "2026-08-31T16:21:02.406Z",
        "MP/constituency-level summary only — not individual project-level data",
        (
            "No project-level data. No contractor information. "
            "No geographical coordinates. No project start/end dates. "
            "API data is cached and may not reflect the most current state."
        ),
    ))

    # ----------------------------------------------------------
    # Step 5: Verify and print summary
    # ----------------------------------------------------------
    print("\n[5/5] Verifying import...")

    counts = {
        "mp_records":      query_db("SELECT COUNT(*) as n FROM mp_records",      one=True)["n"],
        "mp_features":     query_db("SELECT COUNT(*) as n FROM mp_features",     one=True)["n"],
        "anomaly_results": query_db("SELECT COUNT(*) as n FROM anomaly_results", one=True)["n"],
        "risk_scores":     query_db("SELECT COUNT(*) as n FROM risk_scores",     one=True)["n"],
    }

    for table, count in counts.items():
        print(f"      {table}: {count} rows")

    # Risk level distribution
    dist = query_db("""
        SELECT risk_level, COUNT(*) as count
        FROM risk_scores
        GROUP BY risk_level
        ORDER BY count DESC
    """)

    print("\n      Risk level distribution:")
    for row in dist:
        print(f"        {row['risk_level']:<10} {row['count']} records")

    print("\n" + "=" * 60)
    print(f"Import complete. Database: {Config.DATABASE_PATH}")
    print("=" * 60)


if __name__ == "__main__":
    main()
