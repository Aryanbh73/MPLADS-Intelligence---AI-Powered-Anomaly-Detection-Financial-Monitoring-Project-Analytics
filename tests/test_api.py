"""
MPLADS Intelligence & Monitoring Platform
tests/test_api.py

Flask REST API tests.

Tests every endpoint for correct status codes, response structure,
pagination behaviour, filtering, and error handling.

Requires the Flask backend to be running on localhost:5000.

Run from the project root:
    python -m pytest tests/test_api.py -v
"""

import sys
from pathlib import Path

import pytest
import requests

BASE = "http://localhost:5000"
TIMEOUT = 10


def get(path, params=None):
    """Helper: GET request with timeout."""
    return requests.get(BASE + path, params=params, timeout=TIMEOUT)


# ================================================================
# Health check
# ================================================================

class TestHealth:

    def test_health_returns_200(self):
        r = get("/api/health")
        assert r.status_code == 200

    def test_health_success_field(self):
        r = get("/api/health")
        assert r.json().get("success") is True

    def test_health_has_version(self):
        assert "version" in get("/api/health").json()


# ================================================================
# Dashboard summary
# ================================================================

class TestDashboard:

    def test_summary_200(self):
        assert get("/api/dashboard/summary").status_code == 200

    def test_summary_structure(self):
        data = get("/api/dashboard/summary").json()["data"]
        assert "totals" in data
        assert "risk_distribution" in data
        assert "anomaly_counts" in data
        assert "state_count" in data

    def test_summary_total_records(self):
        totals = get("/api/dashboard/summary").json()["data"]["totals"]
        assert totals["total_records"] >= 700

    def test_summary_state_count(self):
        sc = get("/api/dashboard/summary").json()["data"]["state_count"]
        # India has 28 states + 8 UTs
        assert sc >= 28

    def test_summary_allocated_positive(self):
        totals = get("/api/dashboard/summary").json()["data"]["totals"]
        assert totals["total_allocated"] > 0

    def test_summary_anomaly_counts(self):
        ac = get("/api/dashboard/summary").json()["data"]["anomaly_counts"]
        assert "flagged_count" in ac
        assert ac["flagged_count"] > 0


# ================================================================
# Filters endpoint
# ================================================================

class TestFilters:

    def test_filters_200(self):
        assert get("/api/filters").status_code == 200

    def test_filters_has_states(self):
        data = get("/api/filters").json()["data"]
        assert len(data["states"]) >= 28

    def test_filters_has_houses(self):
        data = get("/api/filters").json()["data"]
        assert "Lok Sabha" in data["houses"]
        assert "Rajya Sabha" in data["houses"]

    def test_filters_risk_levels(self):
        data = get("/api/filters").json()["data"]
        for level in ["LOW", "MEDIUM", "HIGH", "CRITICAL"]:
            assert level in data["risk_levels"]


# ================================================================
# Projects list endpoint
# ================================================================

class TestProjects:

    def test_projects_200(self):
        assert get("/api/projects").status_code == 200

    def test_projects_default_pagination(self):
        data = get("/api/projects").json()["data"]
        assert "records" in data
        assert "pagination" in data
        p = data["pagination"]
        assert p["page"] == 1
        assert p["total"] >= 700

    def test_projects_page_size(self):
        data = get("/api/projects", params={"page_size": 10}).json()["data"]
        assert len(data["records"]) == 10

    def test_projects_page_2(self):
        d1 = get("/api/projects", params={"page": 1, "page_size": 5}).json()["data"]
        d2 = get("/api/projects", params={"page": 2, "page_size": 5}).json()["data"]
        ids1 = {r["id"] for r in d1["records"]}
        ids2 = {r["id"] for r in d2["records"]}
        # Pages should not overlap
        assert len(ids1 & ids2) == 0

    def test_projects_filter_state(self):
        data = get("/api/projects", params={"state": "Bihar"}).json()["data"]
        for r in data["records"]:
            assert r["state"] == "Bihar"

    def test_projects_filter_house(self):
        data = get("/api/projects", params={"house": "Lok Sabha", "page_size": 50}).json()["data"]
        for r in data["records"]:
            assert r["house"] == "Lok Sabha"

    def test_projects_filter_risk_level(self):
        data = get("/api/projects", params={"risk_level": "HIGH"}).json()["data"]
        for r in data["records"]:
            assert r["risk_level"] == "HIGH"

    def test_projects_search(self):
        data = get("/api/projects", params={"search": "Delhi"}).json()["data"]
        # All results should mention Delhi in name, state or constituency
        for r in data["records"]:
            combined = (r["mp_name"] + r["state"] + r["constituency"]).lower()
            assert "delhi" in combined

    def test_projects_sort_by_risk_desc(self):
        data = get("/api/projects", params={"sort_by": "risk_score", "sort_dir": "desc", "page_size": 10}).json()["data"]
        scores = [r["risk_score"] for r in data["records"] if r["risk_score"] is not None]
        assert scores == sorted(scores, reverse=True)

    def test_projects_sort_by_risk_asc(self):
        data = get("/api/projects", params={"sort_by": "risk_score", "sort_dir": "asc", "page_size": 10}).json()["data"]
        scores = [r["risk_score"] for r in data["records"] if r["risk_score"] is not None]
        assert scores == sorted(scores)

    def test_projects_record_fields(self):
        """Every record in the list should have the required display fields."""
        required = ["id", "mp_name", "state", "constituency", "allocated_amount",
                    "utilization_percentage", "risk_score", "risk_level"]
        records = get("/api/projects", params={"page_size": 5}).json()["data"]["records"]
        for r in records:
            for field in required:
                assert field in r, f"Missing field '{field}' in project record"

    def test_projects_invalid_page_param(self):
        """Non-integer page should return 400."""
        r = get("/api/projects", params={"page": "abc"})
        assert r.status_code == 400

    def test_projects_detail_200(self):
        """Get the first record and fetch its detail."""
        records = get("/api/projects", params={"page_size": 1}).json()["data"]["records"]
        first_id = records[0]["id"]
        r = get(f"/api/projects/{first_id}")
        assert r.status_code == 200

    def test_projects_detail_has_risk_components(self):
        records = get("/api/projects", params={"page_size": 1}).json()["data"]["records"]
        first_id = records[0]["id"]
        detail = get(f"/api/projects/{first_id}").json()["data"]
        for field in ["financial_risk_component", "completion_risk_component",
                      "payment_risk_component", "mismatch_risk_component", "ai_risk_component"]:
            assert field in detail, f"Missing risk component: {field}"

    def test_projects_detail_has_anomaly_data(self):
        records = get("/api/projects", params={"page_size": 1}).json()["data"]["records"]
        first_id = records[0]["id"]
        detail = get(f"/api/projects/{first_id}").json()["data"]
        assert "anomaly_score" in detail
        assert "anomaly_explanation" in detail

    def test_projects_detail_not_found(self):
        r = get("/api/projects/nonexistent_id_xyz")
        assert r.status_code == 404


# ================================================================
# Anomalies endpoint
# ================================================================

class TestAnomalies:

    def test_anomalies_200(self):
        assert get("/api/anomalies").status_code == 200

    def test_anomalies_only_flagged(self):
        """Every returned record must be flagged (anomaly_prediction = -1 means flagged,
        but the API currently doesn't return anomaly_prediction in list view.
        We check that total < total projects."""
        anom_total = get("/api/anomalies").json()["data"]["pagination"]["total"]
        proj_total = get("/api/projects").json()["data"]["pagination"]["total"]
        assert anom_total < proj_total, "Anomalies should be a subset of all records"
        assert anom_total > 0, "No anomalies found — model may not have run"

    def test_anomalies_filter_level(self):
        data = get("/api/anomalies", params={"level": "HIGH"}).json()["data"]
        for r in data["records"]:
            assert r["anomaly_level"] == "HIGH"

    def test_anomalies_filter_min_score(self):
        data = get("/api/anomalies", params={"min_score": 60}).json()["data"]
        for r in data["records"]:
            assert r["anomaly_score"] >= 60

    def test_anomalies_filter_state(self):
        data = get("/api/anomalies", params={"state": "Uttar Pradesh"}).json()["data"]
        for r in data["records"]:
            assert r["state"] == "Uttar Pradesh"

    def test_anomalies_sorted_by_score_desc(self):
        data = get("/api/anomalies", params={"page_size": 20}).json()["data"]
        scores = [r["anomaly_score"] for r in data["records"]]
        assert scores == sorted(scores, reverse=True)

    def test_anomaly_detail_200(self):
        records = get("/api/anomalies", params={"page_size": 1}).json()["data"]["records"]
        first_id = records[0]["id"]
        r = get(f"/api/anomalies/{first_id}")
        assert r.status_code == 200

    def test_anomaly_detail_has_explanation(self):
        records = get("/api/anomalies", params={"page_size": 1}).json()["data"]["records"]
        first_id = records[0]["id"]
        detail = get(f"/api/anomalies/{first_id}").json()["data"]
        assert "anomaly_explanation" in detail
        assert detail["anomaly_explanation"]  # not empty


# ================================================================
# Analytics endpoints
# ================================================================

class TestAnalytics:

    def test_financial_200(self):
        assert get("/api/analytics/financial").status_code == 200

    def test_financial_has_state_summary(self):
        data = get("/api/analytics/financial").json()["data"]
        assert "state_summary" in data
        assert len(data["state_summary"]) >= 28

    def test_financial_has_utilization_bands(self):
        data = get("/api/analytics/financial").json()["data"]
        assert "utilization_bands" in data
        assert len(data["utilization_bands"]) > 0

    def test_financial_state_summary_fields(self):
        rows = get("/api/analytics/financial").json()["data"]["state_summary"]
        required = ["state", "mp_count", "total_allocated", "total_expenditure", "avg_utilization"]
        for field in required:
            assert field in rows[0], f"Missing field: {field}"

    def test_financial_state_allocated_positive(self):
        rows = get("/api/analytics/financial").json()["data"]["state_summary"]
        for row in rows:
            assert row["total_allocated"] is not None
            assert row["total_allocated"] >= 0, f"Negative total_allocated for {row['state']}"

    def test_risk_analytics_200(self):
        assert get("/api/analytics/risk").status_code == 200

    def test_risk_analytics_structure(self):
        data = get("/api/analytics/risk").json()["data"]
        assert "level_distribution" in data
        assert "component_averages" in data
        assert "top_risk_records" in data

    def test_risk_analytics_level_dist(self):
        rows = get("/api/analytics/risk").json()["data"]["level_distribution"]
        levels = {r["risk_level"] for r in rows}
        assert len(levels) >= 2  # At least LOW and MEDIUM should exist

    def test_risk_analytics_top10(self):
        top = get("/api/analytics/risk").json()["data"]["top_risk_records"]
        assert len(top) <= 10
        # Should be sorted descending
        scores = [r["risk_score"] for r in top]
        assert scores == sorted(scores, reverse=True)

    def test_utilization_200(self):
        assert get("/api/analytics/utilization").status_code == 200

    def test_utilization_state_filter(self):
        data = get("/api/analytics/utilization", params={"state": "Kerala"}).json()["data"]
        for r in data:
            assert r["state"] == "Kerala"


# ================================================================
# Export endpoint
# ================================================================

class TestExport:

    def test_export_risk_csv_200(self):
        r = get("/api/reports/export", params={"type": "risk"})
        assert r.status_code == 200

    def test_export_content_type_csv(self):
        r = get("/api/reports/export", params={"type": "risk"})
        assert "text/csv" in r.headers.get("Content-Type", "")

    def test_export_has_rows(self):
        r = get("/api/reports/export", params={"type": "risk"})
        lines = r.text.strip().split("\n")
        # Header + at least 700 data rows
        assert len(lines) >= 701

    def test_export_csv_has_header(self):
        r = get("/api/reports/export", params={"type": "risk"})
        header = r.text.strip().split("\n")[0]
        assert "mp_name" in header
        assert "risk_score" in header

    def test_export_anomalies_csv_200(self):
        r = get("/api/reports/export", params={"type": "anomalies"})
        assert r.status_code == 200


# ================================================================
# Error handling
# ================================================================

class TestErrorHandling:

    def test_unknown_endpoint_404(self):
        r = get("/api/this_does_not_exist")
        assert r.status_code == 404

    def test_404_returns_json(self):
        r = get("/api/this_does_not_exist")
        assert r.headers.get("Content-Type", "").startswith("application/json")

    def test_project_not_found_404(self):
        r = get("/api/projects/00000000000000000000000a")
        assert r.status_code == 404

    def test_anomaly_not_found_404(self):
        r = get("/api/anomalies/00000000000000000000000b")
        assert r.status_code == 404
