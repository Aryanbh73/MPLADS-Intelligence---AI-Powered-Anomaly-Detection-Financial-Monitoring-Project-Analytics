"""
MPLADS Intelligence & Monitoring Platform
Analytics Routes

GET /api/analytics/financial      — state-wise financial summary + utilization bands
GET /api/analytics/utilization    — utilization statistics
GET /api/analytics/risk           — risk score distribution
GET /api/reports/export           — download records as CSV
"""

import csv
import io
from datetime import datetime
from flask import Blueprint, jsonify, request, Response
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.data_service import get_financial_analytics, get_export_data
from database.db import query_db

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.route("/api/analytics/financial", methods=["GET"])
def financial():
    """State-wise totals and utilization band breakdown."""
    try:
        data = get_financial_analytics()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@analytics_bp.route("/api/analytics/utilization", methods=["GET"])
def utilization():
    """
    Returns utilization data suitable for a histogram or distribution chart.
    Optional ?state= filter.
    """
    try:
        state = request.args.get("state")
        args = []
        where = ""
        if state:
            where = "WHERE state = ?"
            args.append(state)

        rows = query_db(f"""
            SELECT
                mp_name, state, constituency,
                utilization_percentage, completion_rate,
                payment_gap_percentage, allocated_amount
            FROM mp_records
            {where}
            ORDER BY utilization_percentage ASC
        """, args)

        return jsonify({"success": True, "data": rows})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@analytics_bp.route("/api/analytics/risk", methods=["GET"])
def risk_distribution():
    """Risk score statistics and component breakdown for analytics charts."""
    try:
        level_dist = query_db("""
            SELECT risk_level, COUNT(*) AS count,
                   ROUND(AVG(risk_score), 2) AS avg_score,
                   ROUND(MIN(risk_score), 2) AS min_score,
                   ROUND(MAX(risk_score), 2) AS max_score
            FROM risk_scores
            GROUP BY risk_level
            ORDER BY avg_score DESC
        """)

        component_avgs = query_db("""
            SELECT
                ROUND(AVG(financial_risk_component),   2) AS avg_financial,
                ROUND(AVG(completion_risk_component),  2) AS avg_completion,
                ROUND(AVG(payment_risk_component),     2) AS avg_payment,
                ROUND(AVG(mismatch_risk_component),    2) AS avg_mismatch,
                ROUND(AVG(ai_risk_component),          2) AS avg_ai
            FROM risk_scores
        """, one=True)

        top_risk = query_db("""
            SELECT
                r.mp_name, r.state, r.constituency,
                rs.risk_score, rs.risk_level, rs.risk_reasons,
                r.utilization_percentage, r.completion_rate
            FROM risk_scores rs
            JOIN mp_records r ON rs.id = r.id
            ORDER BY rs.risk_score DESC
            LIMIT 10
        """)

        return jsonify({
            "success": True,
            "data": {
                "level_distribution": level_dist,
                "component_averages": component_avgs,
                "top_risk_records": top_risk,
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@analytics_bp.route("/api/reports/export", methods=["GET"])
def export_csv():
    """
    Downloads a CSV file.

    Query params:
      type   'risk' (default) or 'anomalies'
    """
    try:
        export_type = request.args.get("type", "risk")
        rows = get_export_data(export_type)

        if not rows:
            return jsonify({"success": False, "error": "No data to export"}), 404

        # Build the CSV in memory
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"mplads_{export_type}_{timestamp}.csv"

        return Response(
            output.getvalue(),
            mimetype="text/csv",
            headers={"Content-Disposition": f"attachment; filename={filename}"},
        )
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500
