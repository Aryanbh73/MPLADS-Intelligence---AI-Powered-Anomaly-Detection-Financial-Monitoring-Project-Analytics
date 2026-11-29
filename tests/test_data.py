"""
MPLADS Intelligence & Monitoring Platform
tests/test_data.py

Data quality tests.

Tests that the raw JSON file, processed Excel files, and SQLite
database all contain valid, consistent data.

Run from the project root:
    python -m pytest tests/test_data.py -v
"""

import json
import math
import sys
import sqlite3
from pathlib import Path

import pandas as pd
import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

from config import Config


# ================================================================
# Fixtures
# ================================================================

@pytest.fixture(scope="module")
def raw_json():
    """Load the raw JSON file once for all tests in this module."""
    path = Config.RAW_JSON_PATH
    assert path.exists(), f"Raw JSON not found: {path}"
    with open(path, encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="module")
def risk_df():
    """Load the final ML results Excel file."""
    path = Config.RISK_RESULTS_PATH
    assert path.exists(), f"Risk results not found: {path}"
    return pd.read_excel(path)


@pytest.fixture(scope="module")
def db_conn():
    """Open a read-only connection to the SQLite database."""
    db_path = Config.DATABASE_PATH
    assert db_path.exists(), f"Database not found: {db_path}. Run: python scripts/import_database.py"
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    yield conn
    conn.close()


# ================================================================
# Raw JSON tests
# ================================================================

class TestRawJSON:

    def test_file_exists(self, raw_json):
        assert raw_json is not None

    def test_success_flag(self, raw_json):
        assert raw_json.get("success") is True

    def test_has_data_key(self, raw_json):
        assert "data" in raw_json
        assert isinstance(raw_json["data"], list)

    def test_record_count(self, raw_json):
        """Should have at least 700 records (API returns ~774)."""
        assert len(raw_json["data"]) >= 700

    def test_pagination_metadata(self, raw_json):
        pag = raw_json.get("pagination", {})
        assert pag.get("totalCount", 0) > 0
        assert pag.get("totalPages", 0) >= 1

    def test_required_fields_present(self, raw_json):
        required = [
            "id", "mpName", "house", "state", "constituency",
            "allocatedAmount", "totalExpenditure", "utilizationPercentage",
            "completedWorksCount", "recommendedWorksCount",
            "completionRate", "pendingWorks", "unspentAmount",
        ]
        first = raw_json["data"][0]
        for field in required:
            assert field in first, f"Missing field: {field}"

    def test_no_duplicate_ids(self, raw_json):
        ids = [r["id"] for r in raw_json["data"]]
        assert len(ids) == len(set(ids)), "Duplicate IDs found in raw JSON"

    def test_allocated_amounts_positive(self, raw_json):
        """All allocated amounts should be non-negative numbers (0 is valid for unallocated)."""
        bad = [
            r["mpName"] for r in raw_json["data"]
            if isinstance(r.get("allocatedAmount"), (int, float))
            and r["allocatedAmount"] < 0
        ]
        assert len(bad) == 0, f"Negative allocatedAmount: {bad[:5]}"

    def test_utilization_range(self, raw_json):
        """Utilization % should be between 0 and 200 (some may exceed 100)."""
        bad = [
            r["mpName"] for r in raw_json["data"]
            if isinstance(r.get("utilizationPercentage"), (int, float))
            and not (0 <= r["utilizationPercentage"] <= 200)
        ]
        assert len(bad) == 0, f"Out-of-range utilization: {bad[:5]}"

    def test_house_values(self, raw_json):
        """House field should only be Lok Sabha or Rajya Sabha."""
        houses = {r.get("house") for r in raw_json["data"]}
        for h in houses:
            assert h in {"Lok Sabha", "Rajya Sabha"}, f"Unexpected house value: {h}"


# ================================================================
# Processed data (risk results Excel) tests
# ================================================================

class TestRiskDataframe:

    def test_shape(self, risk_df):
        rows, cols = risk_df.shape
        assert rows >= 700, f"Too few rows: {rows}"
        assert cols >= 30, f"Too few columns: {cols}"

    def test_required_columns(self, risk_df):
        required = [
            "id", "mp_name", "house", "state", "constituency",
            "allocated_amount", "total_expenditure", "utilization_percentage",
            "completion_rate", "risk_score_v2", "risk_level_v2",
            "anomaly_score", "anomaly_level", "anomaly_explanation",
        ]
        for col in required:
            assert col in risk_df.columns, f"Missing column: {col}"

    def test_no_null_ids(self, risk_df):
        assert risk_df["id"].isnull().sum() == 0

    def test_risk_score_range(self, risk_df):
        """Risk scores must be between 0 and 100."""
        scores = risk_df["risk_score_v2"].dropna()
        assert (scores >= 0).all(), "Some risk scores are below 0"
        assert (scores <= 100).all(), "Some risk scores exceed 100"

    def test_anomaly_score_range(self, risk_df):
        """Anomaly scores must be between 0 and 100."""
        scores = risk_df["anomaly_score"].dropna()
        assert (scores >= 0).all()
        assert (scores <= 100).all()

    def test_risk_levels_valid(self, risk_df):
        valid = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
        actual = set(risk_df["risk_level_v2"].dropna().unique())
        invalid = actual - valid
        assert len(invalid) == 0, f"Invalid risk levels: {invalid}"

    def test_anomaly_prediction_values(self, risk_df):
        """Isolation Forest outputs only 1 or -1."""
        valid = {1, -1}
        actual = set(risk_df["anomaly_prediction"].dropna().unique())
        invalid = actual - valid
        assert len(invalid) == 0, f"Unexpected anomaly_prediction values: {invalid}"

    def test_risk_components_sum_bounded(self, risk_df):
        """Component scores must not sum to more than 100."""
        components = [
            "financial_risk_component", "completion_risk_component",
            "payment_risk_component", "mismatch_risk_component", "ai_risk_component",
        ]
        total = risk_df[components].sum(axis=1)
        assert (total <= 100.01).all(), "Component sum exceeds 100 for some records"

    def test_no_all_null_rows(self, risk_df):
        """No row should be entirely null."""
        all_null = risk_df.isnull().all(axis=1)
        assert all_null.sum() == 0

    def test_state_not_empty(self, risk_df):
        assert risk_df["state"].isnull().sum() == 0
        assert (risk_df["state"].str.strip() != "").all()

    def test_known_data_issues_documented(self, risk_df):
        """
        Known issue: some records have pending_works < 0.
        This test confirms the issue exists (it's a data reality, not a code bug)
        and that it has been documented rather than silently hidden.
        """
        negative_pending = (risk_df["pending_works"] < 0).sum()
        # We expect this to be > 0 (known data issue in the source API)
        # If it ever becomes 0, the data may have been fixed upstream.
        print(f"\n  [info] Records with negative pending_works: {negative_pending}")
        # Not an assertion failure — just a documented reality check.


# ================================================================
# SQLite database tests
# ================================================================

class TestDatabase:

    def _query(self, conn, sql, args=()):
        cur = conn.execute(sql, args)
        return cur.fetchall()

    def test_tables_exist(self, db_conn):
        tables = {
            row[0] for row in
            self._query(db_conn,
                "SELECT name FROM sqlite_master WHERE type='table'")
        }
        for expected in ["mp_records", "mp_features", "anomaly_results", "risk_scores"]:
            assert expected in tables, f"Missing table: {expected}"

    def test_mp_records_count(self, db_conn):
        count = self._query(db_conn, "SELECT COUNT(*) FROM mp_records")[0][0]
        assert count >= 700, f"Too few rows in mp_records: {count}"

    def test_risk_scores_count_matches_records(self, db_conn):
        mp_count   = self._query(db_conn, "SELECT COUNT(*) FROM mp_records")[0][0]
        risk_count = self._query(db_conn, "SELECT COUNT(*) FROM risk_scores")[0][0]
        assert mp_count == risk_count, "mp_records and risk_scores row counts differ"

    def test_foreign_keys_valid(self, db_conn):
        """Every anomaly_results row must have a matching mp_records row."""
        orphans = self._query(db_conn, """
            SELECT COUNT(*) FROM anomaly_results a
            LEFT JOIN mp_records r ON a.id = r.id
            WHERE r.id IS NULL
        """)[0][0]
        assert orphans == 0, f"{orphans} orphaned rows in anomaly_results"

    def test_risk_score_range_in_db(self, db_conn):
        rows = self._query(db_conn,
            "SELECT COUNT(*) FROM risk_scores WHERE risk_score < 0 OR risk_score > 100")
        assert rows[0][0] == 0, "Some DB risk scores are out of [0, 100] range"

    def test_allocated_amounts_positive_in_db(self, db_conn):
        rows = self._query(db_conn,
            "SELECT COUNT(*) FROM mp_records WHERE allocated_amount < 0")
        assert rows[0][0] == 0

    def test_states_not_null(self, db_conn):
        rows = self._query(db_conn,
            "SELECT COUNT(*) FROM mp_records WHERE state IS NULL OR state = ''")
        assert rows[0][0] == 0

    def test_index_exists(self, db_conn):
        indexes = {
            row[0] for row in
            self._query(db_conn,
                "SELECT name FROM sqlite_master WHERE type='index'")
        }
        assert "idx_mp_records_state" in indexes
        assert "idx_risk_scores_level" in indexes

    def test_data_source_recorded(self, db_conn):
        rows = self._query(db_conn, "SELECT COUNT(*) FROM data_sources")
        assert rows[0][0] >= 1, "No data_sources metadata recorded"
