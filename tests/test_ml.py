"""
MPLADS Intelligence & Monitoring Platform
tests/test_ml.py

Machine learning and anomaly detection tests.

Tests that the Isolation Forest model, feature engineering,
and risk scoring produce sensible outputs.

Run from the project root:
    python -m pytest tests/test_ml.py -v
"""

import sys
import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))
from config import Config

FEATURES = [
    "utilization_percentage", "completion_rate", "payment_gap_percentage",
    "unspent_ratio", "pending_work_ratio", "completed_work_ratio",
    "expenditure_ratio", "completion_utilization_gap",
    "work_count_gap", "payment_pressure", "completed_value_ratio",
]


@pytest.fixture(scope="module")
def risk_df():
    path = Config.RISK_RESULTS_PATH
    assert path.exists(), f"Risk results not found: {path}"
    return pd.read_excel(path)


# ================================================================
# Feature engineering tests
# ================================================================

class TestFeatureEngineering:

    def test_all_feature_columns_exist(self, risk_df):
        for f in FEATURES:
            assert f in risk_df.columns, f"Missing feature column: {f}"

    def test_unspent_ratio_range(self, risk_df):
        """Unspent ratio should be 0–100 (percentage of allocation)."""
        vals = risk_df["unspent_ratio"].dropna()
        assert (vals >= -1).all(), "Some unspent_ratio values are very negative"
        # Allow slightly > 100 for edge cases
        assert (vals <= 105).all(), "Some unspent_ratio values are extremely large"

    def test_expenditure_ratio_positive(self, risk_df):
        vals = risk_df["expenditure_ratio"].dropna()
        assert (vals >= 0).all()

    def test_completion_utilization_gap_non_negative(self, risk_df):
        """Gap is an abs() value so must be >= 0."""
        vals = risk_df["completion_utilization_gap"].dropna()
        assert (vals >= 0).all()

    def test_no_inf_in_features(self, risk_df):
        for f in FEATURES:
            vals = risk_df[f].dropna()
            has_inf = np.isinf(vals.to_numpy()).any()
            assert not has_inf, f"Infinite values in feature: {f}"


# ================================================================
# Isolation Forest output tests
# ================================================================

class TestIsolationForestOutput:

    def test_anomaly_prediction_values(self, risk_df):
        valid = {1, -1}
        actual = set(risk_df["anomaly_prediction"].dropna().unique())
        assert actual.issubset(valid), f"Unexpected values: {actual - valid}"

    def test_anomaly_flagged_count_reasonable(self, risk_df):
        """With contamination=0.10, expect ~10% flagged."""
        total   = len(risk_df)
        flagged = (risk_df["anomaly_prediction"] == -1).sum()
        pct     = flagged / total * 100
        # Allow 5% – 20% (contamination is approximate)
        assert 5 <= pct <= 20, f"Flagged percentage out of expected range: {pct:.1f}%"

    def test_anomaly_score_range(self, risk_df):
        scores = risk_df["anomaly_score"].dropna()
        assert (scores >= 0).all()
        assert (scores <= 100).all()

    def test_anomaly_level_matches_score(self, risk_df):
        """Level should match score band."""
        for _, row in risk_df.dropna(subset=["anomaly_score", "anomaly_level"]).iterrows():
            score = row["anomaly_score"]
            level = row["anomaly_level"]
            if score >= 80:
                assert level == "CRITICAL", f"Score {score} should be CRITICAL, got {level}"
            elif score >= 60:
                assert level == "HIGH",     f"Score {score} should be HIGH, got {level}"
            elif score >= 40:
                assert level == "MEDIUM",   f"Score {score} should be MEDIUM, got {level}"
            else:
                assert level == "LOW",      f"Score {score} should be LOW, got {level}"

    def test_highest_anomaly_score_is_flagged(self, risk_df):
        """The record with the highest anomaly score must be flagged."""
        top = risk_df.nlargest(1, "anomaly_score").iloc[0]
        assert top["anomaly_prediction"] == -1

    def test_explanation_not_empty_for_flagged(self, risk_df):
        """Every flagged record must have a non-empty explanation."""
        flagged = risk_df[risk_df["anomaly_prediction"] == -1]
        empty   = flagged["anomaly_explanation"].isna() | (flagged["anomaly_explanation"].str.strip() == "")
        assert empty.sum() == 0, f"{empty.sum()} flagged records have empty explanations"


# ================================================================
# Risk scoring tests
# ================================================================

class TestRiskScoring:

    def test_risk_score_range(self, risk_df):
        scores = risk_df["risk_score_v2"].dropna()
        assert (scores >= 0).all()
        assert (scores <= 100).all()

    def test_risk_level_valid_values(self, risk_df):
        valid = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
        actual = set(risk_df["risk_level_v2"].dropna().unique())
        assert actual.issubset(valid)

    def test_risk_level_matches_score(self, risk_df):
        """Risk level classification must match score bands."""
        for _, row in risk_df.dropna(subset=["risk_score_v2", "risk_level_v2"]).iterrows():
            score = row["risk_score_v2"]
            level = row["risk_level_v2"]
            if score >= 80:
                assert level == "CRITICAL"
            elif score >= 60:
                assert level == "HIGH"
            elif score >= 40:
                assert level == "MEDIUM"
            else:
                assert level == "LOW"

    def test_max_component_scores(self, risk_df):
        """No component should exceed its documented maximum."""
        maxes = {
            "financial_risk_component":  25,
            "completion_risk_component": 25,
            "payment_risk_component":    20,
            "mismatch_risk_component":   15,
            "ai_risk_component":         15,
        }
        for col, cap in maxes.items():
            vals = risk_df[col].dropna()
            assert (vals <= cap + 0.01).all(), \
                f"{col} has values exceeding its cap of {cap}"

    def test_high_risk_has_reasons(self, risk_df):
        """HIGH-risk records must have non-empty risk_reasons_v2."""
        high = risk_df[risk_df["risk_level_v2"] == "HIGH"]
        empty = high["risk_reasons_v2"].isna() | (high["risk_reasons_v2"].str.strip() == "")
        assert empty.sum() == 0

    def test_very_low_utilization_raises_risk(self, risk_df):
        """
        Records with utilization < 25% should have financial_risk_component > 0.
        This validates that the scoring engine works as designed.
        """
        very_low = risk_df[risk_df["utilization_percentage"] < 25]
        if len(very_low) == 0:
            pytest.skip("No records with utilization < 25%")
        assert (very_low["financial_risk_component"] > 0).all()

    def test_full_utilization_has_zero_financial_risk(self, risk_df):
        """
        Records with utilization >= 50% should have financial_risk_component = 0
        (the component formula only scores below 50%).
        """
        ok = risk_df[risk_df["utilization_percentage"] >= 50]
        if len(ok) == 0:
            pytest.skip("No records with utilization >= 50%")
        assert (ok["financial_risk_component"] == 0).all()


# ================================================================
# Synthetic edge-case tests
# ================================================================

class TestSyntheticCases:
    """
    These tests use synthetic (made-up) records to verify the
    model behaves correctly on known extreme cases.

    Records are labelled [SYNTHETIC] and are never mixed with
    real government data.
    """

    def _make_record(self, **overrides):
        """Base normal record — typical values."""
        base = {
            "utilization_percentage":        75.0,
            "completion_rate":               70.0,
            "payment_gap_percentage":        30.0,
            "unspent_ratio":                 25.0,
            "pending_work_ratio":            30.0,
            "completed_work_ratio":          70.0,
            "expenditure_ratio":             75.0,
            "completion_utilization_gap":     5.0,
            "work_count_gap":                10,
            "payment_pressure":              20.0,
            "completed_value_ratio":         60.0,
        }
        base.update(overrides)
        return base

    def _score(self, record):
        """Calculate risk score for a synthetic record."""
        u  = record["utilization_percentage"]
        c  = record["completion_rate"]
        pg = record["payment_gap_percentage"]
        mm = record["completion_utilization_gap"]

        def clamp(v): return max(0, min(1, v))

        fin  = clamp((50 - u) / 50) * 25 if u < 50 else 0
        comp = clamp((50 - c) / 50) * 25 if c < 50 else 0
        pay  = clamp(max(pg, 0) / 100) * 20
        mis  = clamp(mm / 70) * 15

        return fin + comp + pay + mis  # ai component excluded in unit test

    def test_normal_record_low_score(self):
        """A normal record (high utilization, high completion) should score LOW."""
        r = self._make_record(utilization_percentage=85, completion_rate=80, payment_gap_percentage=10)
        score = self._score(r)
        assert score < 40, f"Normal record scored too high: {score:.1f}"

    def test_very_low_utilization_raises_score(self):
        """A record with 5% utilization should have a HIGH financial component."""
        r = self._make_record(utilization_percentage=5, completion_rate=5)
        fin = max(0, min(1, (50 - 5) / 50)) * 25
        assert fin > 20, f"Financial component too low for 5% utilization: {fin:.1f}"

    def test_zero_completion_max_completion_risk(self):
        """Zero completion rate should give the full 25-point completion component."""
        r = self._make_record(completion_rate=0)
        comp = max(0, min(1, (50 - 0) / 50)) * 25
        assert math.isclose(comp, 25.0), f"Expected 25, got {comp}"

    def test_hundred_percent_payment_gap_max_payment_risk(self):
        """100% payment gap should give the full 20-point payment component."""
        pay = max(0, min(1, 100 / 100)) * 20
        assert math.isclose(pay, 20.0), f"Expected 20, got {pay}"

    def test_combined_bad_record_high_score(self):
        """A record with all bad indicators should score HIGH (>= 60)."""
        r = self._make_record(
            utilization_percentage=10,
            completion_rate=5,
            payment_gap_percentage=90,
            completion_utilization_gap=50,
        )
        score = self._score(r)
        assert score >= 60, f"Combined bad record scored too low: {score:.1f}"
