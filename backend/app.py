"""
MPLADS Intelligence & Monitoring Platform
Main Flask Application Entry Point

Run with:
    cd backend
    python app.py

Or from the project root:
    python backend/app.py
"""

import sys
from pathlib import Path

# Add backend directory to path so relative imports work
sys.path.insert(0, str(Path(__file__).resolve().parent))

from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from routes.dashboard import dashboard_bp
from routes.projects import projects_bp
from routes.anomalies import anomalies_bp
from routes.analytics import analytics_bp


def create_app():
    """
    Application factory function.
    Creates and configures the Flask app.
    """
    app = Flask(__name__)

    # Allow the frontend (served from any origin locally) to call our API.
    # In production you would restrict this to your actual domain.
    CORS(app, origins=Config.CORS_ORIGINS)

    # ----------------------------------------------------------
    # Register route blueprints
    # Each blueprint is defined in its own file inside routes/
    # ----------------------------------------------------------
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(projects_bp)
    app.register_blueprint(anomalies_bp)
    app.register_blueprint(analytics_bp)

    # ----------------------------------------------------------
    # Global error handlers
    # These catch errors that slip through individual routes.
    # ----------------------------------------------------------
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({
            "success": False,
            "error": "Endpoint not found",
            "hint": "Check /api/health for available routes"
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(e):
        return jsonify({
            "success": False,
            "error": "Method not allowed"
        }), 405

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({
            "success": False,
            "error": "Internal server error",
            "detail": str(e)
        }), 500

    return app


if __name__ == "__main__":
    # Verify the database exists before starting
    db_path = Config.DATABASE_PATH
    if not db_path.exists():
        print("=" * 60)
        print("ERROR: Database not found.")
        print(f"Expected at: {db_path}")
        print()
        print("Run the import script first:")
        print("  python scripts/import_database.py")
        print("=" * 60)
        sys.exit(1)

    app = create_app()

    print("=" * 60)
    print("MPLADS Intelligence & Monitoring Platform")
    print(f"Backend starting on http://localhost:{Config.PORT}")
    print("Press Ctrl+C to stop.")
    print("=" * 60)

    app.run(
        host=Config.HOST,
        port=Config.PORT,
        debug=Config.DEBUG,
    )
