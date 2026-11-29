"""
MPLADS Intelligence & Monitoring Platform
Dashboard Routes

GET /api/health          — backend health check
GET /api/dashboard/summary — KPI numbers for the main dashboard
GET /api/filters         — available dropdown options for the frontend
"""

from flask import Blueprint, jsonify
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.data_service import get_summary, get_filter_options

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/api/health", methods=["GET"])
def health():
    """Simple health check — the frontend polls this on startup."""
    return jsonify({
        "success": True,
        "status": "ok",
        "service": "MPLADS Intelligence & Monitoring Platform",
        "version": "1.0.0",
    })


@dashboard_bp.route("/api/dashboard/summary", methods=["GET"])
def summary():
    """Returns all KPI numbers needed to populate the dashboard cards."""
    try:
        data = get_summary()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@dashboard_bp.route("/api/filters", methods=["GET"])
def filters():
    """Returns lists of valid values for state, house, risk-level dropdowns."""
    try:
        data = get_filter_options()
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500
