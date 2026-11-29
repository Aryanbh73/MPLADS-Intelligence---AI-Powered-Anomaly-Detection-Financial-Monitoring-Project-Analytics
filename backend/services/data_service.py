"""
MPLADS Intelligence & Monitoring Platform
Data Service

Centralised database query functions used by all Flask routes.
Every function returns plain Python dicts — never raw SQLite Row objects.
"""

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from database.db import query_db
from config import Config


# ----------------------------------------------------------------
# Dashboard summary
# ----------------------------------------------------------------
def get_summary():
    """High-level KPI numbers for the dashboard."""

    totals = query_db("""
        SELECT
            COUNT(*)                            AS total_records,
            SUM(allocated_amount)               AS total_allocated,
            SUM(total_expenditure)              AS total_expenditure,
            AVG(utilization_percentage)         AS avg_utilization,
            SUM(completed_works_count)          AS total_completed_works,
            SUM(recommended_works_count)        AS total_recommended_works,
            SUM(pending_works)                  AS total_pending_works
        FROM mp_records
    """, one=True)

    risk_dist = query_db("""
        SELECT risk_level, COUNT(*) AS count
        FROM risk_scores
        GROUP BY risk_level
    """)

    anomaly_counts = query_db("""
        SELECT
            COUNT(*) FILTER (WHERE anomaly_prediction = -1) AS flagged_count,
            COUNT(*) FILTER (WHERE anomaly_level = 'CRITICAL') AS critical_count,
            COUNT(*) FILTER (WHERE anomaly_level = 'HIGH') AS high_count
        FROM anomaly_results
    """, one=True)

    house_dist = query_db("""
        SELECT house, COUNT(*) AS count
        FROM mp_records
        GROUP BY house
    """)

    state_count = query_db("""
        SELECT COUNT(DISTINCT state) AS state_count FROM mp_records
    """, one=True)

    return {
        "totals": totals,
        "risk_distribution": risk_dist,
        "anomaly_counts": anomaly_counts,
        "house_distribution": house_dist,
        "state_count": state_count["state_count"],
        "data_source": Config.API_SOURCE,
    }


# ----------------------------------------------------------------
# MP records list (with filtering, sorting, pagination)
# ----------------------------------------------------------------
def get_mp_records(
    page=1,
    page_size=None,
    state=None,
    house=None,
    risk_level=None,
    search=None,
    sort_by="risk_score",
    sort_dir="desc",
):
    page_size = page_size or Config.DEFAULT_PAGE_SIZE
    page_size = min(page_size, Config.MAX_PAGE_SIZE)
    offset = (page - 1) * page_size

    # Allowed sort columns (whitelist to prevent SQL injection)
    allowed_sorts = {
        "risk_score", "mp_name", "state", "allocated_amount",
        "utilization_percentage", "completion_rate",
        "anomaly_score", "constituency",
    }
    if sort_by not in allowed_sorts:
        sort_by = "risk_score"
    sort_dir = "ASC" if sort_dir.lower() == "asc" else "DESC"

    # Build WHERE clause dynamically
    conditions = []
    args = []

    if state:
        conditions.append("r.state = ?")
        args.append(state)
    if house:
        conditions.append("r.house = ?")
        args.append(house)
    if risk_level:
        conditions.append("rs.risk_level = ?")
        args.append(risk_level.upper())
    if search:
        conditions.append("(r.mp_name LIKE ? OR r.constituency LIKE ? OR r.state LIKE ?)")
        like = f"%{search}%"
        args += [like, like, like]

    where = ("WHERE " + " AND ".join(conditions)) if conditions else ""

    # Map sort column to its table alias
    sort_col_map = {
        "risk_score":            "rs.risk_score",
        "mp_name":               "r.mp_name",
        "state":                 "r.state",
        "constituency":          "r.constituency",
        "allocated_amount":      "r.allocated_amount",
        "utilization_percentage":"r.utilization_percentage",
        "completion_rate":       "r.completion_rate",
        "anomaly_score":         "a.anomaly_score",
    }
    order_col = sort_col_map.get(sort_by, "rs.risk_score")

    # Count total matching rows (for pagination)
    count_sql = f"""
        SELECT COUNT(*) AS total
        FROM mp_records r
        LEFT JOIN risk_scores rs ON r.id = rs.id
        LEFT JOIN anomaly_results a ON r.id = a.id
        {where}
    """
    total = query_db(count_sql, args, one=True)["total"]

    # Fetch the page
    data_sql = f"""
        SELECT
            r.id, r.mp_name, r.house, r.state, r.constituency,
            r.allocated_amount, r.total_expenditure, r.unspent_amount,
            r.utilization_percentage, r.completion_rate,
            r.recommended_works_count, r.completed_works_count, r.pending_works,
            r.payment_gap_percentage, r.in_progress_payment,
            rs.risk_score, rs.risk_level, rs.risk_reasons,
            rs.financial_risk_component, rs.completion_risk_component,
            rs.payment_risk_component, rs.mismatch_risk_component, rs.ai_risk_component,
            a.anomaly_score, a.anomaly_level, a.anomaly_prediction
        FROM mp_records r
        LEFT JOIN risk_scores rs ON r.id = rs.id
        LEFT JOIN anomaly_results a ON r.id = a.id
        {where}
        ORDER BY {order_col} {sort_dir} NULLS LAST
        LIMIT ? OFFSET ?
    """
    rows = query_db(data_sql, args + [page_size, offset])

    return {
        "records": rows,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, -(-total // page_size)),  # ceiling division
        },
    }


# ----------------------------------------------------------------
# Single MP record detail
# ----------------------------------------------------------------
def get_mp_detail(record_id):
    row = query_db("""
        SELECT
            r.*,
            f.unspent_ratio, f.pending_work_ratio, f.completed_work_ratio,
            f.expenditure_ratio, f.completion_utilization_gap,
            f.work_count_gap, f.payment_pressure, f.completed_value_ratio,
            a.anomaly_prediction, a.raw_anomaly_score, a.anomaly_score,
            a.anomaly_level, a.anomaly_explanation,
            rs.risk_score, rs.risk_level, rs.risk_reasons,
            rs.financial_risk_component, rs.completion_risk_component,
            rs.payment_risk_component, rs.mismatch_risk_component, rs.ai_risk_component
        FROM mp_records r
        LEFT JOIN mp_features f      ON r.id = f.id
        LEFT JOIN anomaly_results a  ON r.id = a.id
        LEFT JOIN risk_scores rs     ON r.id = rs.id
        WHERE r.id = ?
    """, [record_id], one=True)
    return row


# ----------------------------------------------------------------
# Anomaly records (filtered)
# ----------------------------------------------------------------
def get_anomalies(
    page=1,
    page_size=None,
    level=None,
    state=None,
    min_score=None,
    sort_by="anomaly_score",
    sort_dir="desc",
):
    page_size = page_size or Config.DEFAULT_PAGE_SIZE
    page_size = min(page_size, Config.MAX_PAGE_SIZE)
    offset = (page - 1) * page_size

    conditions = ["a.anomaly_prediction = -1"]   # Only flagged records
    args = []

    if level:
        conditions.append("a.anomaly_level = ?")
        args.append(level.upper())
    if state:
        conditions.append("r.state = ?")
        args.append(state)
    if min_score is not None:
        conditions.append("a.anomaly_score >= ?")
        args.append(float(min_score))

    where = "WHERE " + " AND ".join(conditions)

    sort_dir = "ASC" if sort_dir.lower() == "asc" else "DESC"

    total = query_db(f"""
        SELECT COUNT(*) AS total
        FROM anomaly_results a
        JOIN mp_records r ON a.id = r.id
        {where}
    """, args, one=True)["total"]

    rows = query_db(f"""
        SELECT
            r.id, r.mp_name, r.house, r.state, r.constituency,
            r.allocated_amount, r.utilization_percentage, r.completion_rate,
            a.anomaly_score, a.anomaly_level, a.anomaly_explanation,
            rs.risk_score, rs.risk_level
        FROM anomaly_results a
        JOIN mp_records r    ON a.id = r.id
        LEFT JOIN risk_scores rs ON a.id = rs.id
        {where}
        ORDER BY a.{sort_by} {sort_dir} NULLS LAST
        LIMIT ? OFFSET ?
    """, args + [page_size, offset])

    return {
        "records": rows,
        "pagination": {
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": max(1, -(-total // page_size)),
        },
    }


# ----------------------------------------------------------------
# Financial analytics
# ----------------------------------------------------------------
def get_financial_analytics():
    state_summary = query_db("""
        SELECT
            r.state,
            COUNT(*)                                      AS mp_count,
            COALESCE(SUM(r.allocated_amount), 0)          AS total_allocated,
            COALESCE(SUM(r.total_expenditure), 0)         AS total_expenditure,
            COALESCE(AVG(r.utilization_percentage), 0)    AS avg_utilization,
            COALESCE(SUM(r.unspent_amount), 0)            AS total_unspent,
            COALESCE(AVG(r.completion_rate), 0)           AS avg_completion_rate
        FROM mp_records r
        GROUP BY r.state
        ORDER BY total_allocated DESC
    """)

    utilization_bands = query_db("""
        SELECT
            CASE
                WHEN utilization_percentage < 25  THEN '0-25%'
                WHEN utilization_percentage < 50  THEN '25-50%'
                WHEN utilization_percentage < 75  THEN '50-75%'
                WHEN utilization_percentage < 100 THEN '75-100%'
                ELSE '>100%'
            END AS band,
            COUNT(*) AS count
        FROM mp_records
        GROUP BY band
        ORDER BY band
    """)

    percentile_stats = query_db("""
        SELECT
            MIN(utilization_percentage)  AS min_utilization,
            MAX(utilization_percentage)  AS max_utilization,
            AVG(utilization_percentage)  AS avg_utilization,
            MIN(completion_rate)         AS min_completion,
            MAX(completion_rate)         AS max_completion,
            AVG(completion_rate)         AS avg_completion,
            MIN(payment_gap_percentage)  AS min_payment_gap,
            MAX(payment_gap_percentage)  AS max_payment_gap,
            AVG(payment_gap_percentage)  AS avg_payment_gap
        FROM mp_records
    """, one=True)

    return {
        "state_summary": state_summary,
        "utilization_bands": utilization_bands,
        "overall_stats": percentile_stats,
    }


# ----------------------------------------------------------------
# Available filter values (for dropdowns)
# ----------------------------------------------------------------
def get_filter_options():
    states = query_db("SELECT DISTINCT state FROM mp_records ORDER BY state")
    houses = query_db("SELECT DISTINCT house FROM mp_records ORDER BY house")

    return {
        "states": [r["state"] for r in states],
        "houses": [r["house"] for r in houses],
        "risk_levels": ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
        "anomaly_levels": ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
    }


# ----------------------------------------------------------------
# CSV export data
# ----------------------------------------------------------------
def get_export_data(export_type="risk"):
    if export_type == "anomalies":
        return query_db("""
            SELECT
                r.mp_name, r.house, r.state, r.constituency,
                r.allocated_amount, r.utilization_percentage, r.completion_rate,
                a.anomaly_score, a.anomaly_level, a.anomaly_explanation,
                rs.risk_score, rs.risk_level, rs.risk_reasons
            FROM anomaly_results a
            JOIN mp_records r ON a.id = r.id
            LEFT JOIN risk_scores rs ON a.id = rs.id
            WHERE a.anomaly_prediction = -1
            ORDER BY a.anomaly_score DESC
        """)

    # Default: all records with risk scores
    return query_db("""
        SELECT
            r.mp_name, r.house, r.state, r.constituency,
            r.allocated_amount, r.total_expenditure, r.unspent_amount,
            r.utilization_percentage, r.completion_rate,
            r.recommended_works_count, r.completed_works_count, r.pending_works,
            r.payment_gap_percentage,
            rs.risk_score, rs.risk_level, rs.risk_reasons,
            a.anomaly_score, a.anomaly_level
        FROM mp_records r
        LEFT JOIN risk_scores rs ON r.id = rs.id
        LEFT JOIN anomaly_results a ON r.id = a.id
        ORDER BY rs.risk_score DESC
    """)
