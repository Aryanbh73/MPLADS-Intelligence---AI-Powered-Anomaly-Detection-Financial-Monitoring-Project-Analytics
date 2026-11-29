"""
MPLADS Intelligence & Monitoring Platform
Project (MP Record) Routes

GET /api/projects              — paginated, filtered list of MP records
GET /api/projects/<id>         — single MP record detail
"""

from flask import Blueprint, jsonify, request
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from services.data_service import get_mp_records, get_mp_detail

projects_bp = Blueprint("projects", __name__)


@projects_bp.route("/api/projects", methods=["GET"])
def list_projects():
    """
    Returns a paginated list of MP records.

    Query parameters:
      page        int    Page number (default 1)
      page_size   int    Records per page (default 25, max 200)
      state       str    Filter by exact state name
      house       str    Filter by 'Lok Sabha' or 'Rajya Sabha'
      risk_level  str    Filter by LOW / MEDIUM / HIGH / CRITICAL
      search      str    Search mp_name, constituency, state
      sort_by     str    Column to sort by (default: risk_score)
      sort_dir    str    asc or desc (default: desc)
    """
    try:
        page       = int(request.args.get("page", 1))
        page_size  = int(request.args.get("page_size", 25))
        state      = request.args.get("state")
        house      = request.args.get("house")
        risk_level = request.args.get("risk_level")
        search     = request.args.get("search")
        sort_by    = request.args.get("sort_by", "risk_score")
        sort_dir   = request.args.get("sort_dir", "desc")

        if page < 1:
            page = 1

        data = get_mp_records(
            page=page,
            page_size=page_size,
            state=state,
            house=house,
            risk_level=risk_level,
            search=search,
            sort_by=sort_by,
            sort_dir=sort_dir,
        )
        return jsonify({"success": True, "data": data})

    except ValueError as e:
        return jsonify({"success": False, "error": f"Invalid parameter: {e}"}), 400
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@projects_bp.route("/api/projects/<record_id>", methods=["GET"])
def get_project(record_id):
    """Returns full detail for a single MP record including risk and anomaly data."""
    try:
        data = get_mp_detail(record_id)
        if data is None:
            return jsonify({"success": False, "error": "Record not found"}), 404
        return jsonify({"success": True, "data": data})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500
