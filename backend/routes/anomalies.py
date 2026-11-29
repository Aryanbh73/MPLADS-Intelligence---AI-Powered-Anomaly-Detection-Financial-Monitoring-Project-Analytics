"""
MPLADS Intelligence & Monitoring Platform
Anomaly Detection Routes

GET /api/anomalies         — paginated list of flagged (anomalous) records
GET /api/anomalies/<id>    — detail for one anomalous record
"""

from flask import Blueprint, jsonify, request
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.data_service import get_anomalies, get_mp_detail

anomalies_bp = Blueprint("anomalies", __name__)


@anomalies_bp.route("/api/anomalies", methods=["GET"])
def list_anomalies():
    """
    Returns records flagged as anomalous by the Isolation Forest model.

    Query parameters:
      page       int    Page number (default 1)
      page_size  int    Records per page (default 25)
      level      str    Filter by anomaly level: LOW / MEDIUM / HIGH / CRITICAL
      state      str    Filter by state name
      min_score  float  Minimum anomaly score (0–100)
      sort_by    str    Column to sort by (default: anomaly_score)
      sort_dir   str    asc or desc (default: desc)
    """
    try:
        page      = int(request.args.get("page", 1))
        page_size = int(request.args.get("page_size", 25))
        level     = request.args.get("level")
        state     = request.args.get("state")
        min_score = request.args.get("min_score")
        sort_by   = request.args.get("sort_by", "anomaly_score")
        sort_dir  = request.args.get("sort_dir", "desc")

        data = get_anomalies(
            page=page,
            page_size=page_size,
            level=level,
            state=state,
            min_score=float(min_score) if min_score else None,
            sort_by=sort_by,
            sort_dir=sort_dir,
        )
        return jsonify({"success": True, "data": data})

    except ValueError as e:
        return jsonify({"success": False, "error": f"Invalid parameter: {e}"}), 400
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@anomalies_bp.route("/api/anomalies/<record_id>", methods=["GET"])
def get_anomaly_detail(record_id):
    """Returns the full anomaly and risk detail for a single record."""
    try:
        data = get_mp_detail(record_id)
        if data is None:
            return jsonify({"success": False, "error": "Record not found"}), 404
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500
