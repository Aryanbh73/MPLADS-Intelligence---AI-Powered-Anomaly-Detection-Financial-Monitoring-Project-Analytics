"""
MPLADS Intelligence & Monitoring Platform
Backend Configuration

All configurable values live here.
Import this module in other backend files using:
    from config import Config
"""

import os
from pathlib import Path

# Root of the entire project (one level above backend/)
PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Config:
    # ----------------------------------------------------------
    # Flask settings
    # ----------------------------------------------------------
    DEBUG = True           # Set to False in production
    HOST = "0.0.0.0"       # Listen on all interfaces locally
    PORT = 5000

    # ----------------------------------------------------------
    # Database
    # ----------------------------------------------------------
    # SQLite database stored inside the project data folder.
    DATABASE_PATH = PROJECT_ROOT / "data" / "mplads.db"
    DATABASE_URI = f"sqlite:///{DATABASE_PATH}"

    # ----------------------------------------------------------
    # Data files
    # ----------------------------------------------------------
    RAW_JSON_PATH = PROJECT_ROOT / "data" / "raw" / "mps_raw.json"
    RISK_RESULTS_PATH = (
        PROJECT_ROOT / "data" / "processed" / "mps_risk_results_v2.xlsx"
    )

    # ----------------------------------------------------------
    # CORS — allow the frontend (served from any origin locally)
    # ----------------------------------------------------------
    CORS_ORIGINS = ["*"]

    # ----------------------------------------------------------
    # Pagination defaults
    # ----------------------------------------------------------
    DEFAULT_PAGE_SIZE = 25
    MAX_PAGE_SIZE = 200

    # ----------------------------------------------------------
    # Risk score thresholds
    # (These match risk_engine_v2.py — do not change independently)
    # ----------------------------------------------------------
    RISK_THRESHOLDS = {
        "LOW":      (0,  39.99),
        "MEDIUM":   (40, 59.99),
        "HIGH":     (60, 79.99),
        "CRITICAL": (80, 100),
    }

    # ----------------------------------------------------------
    # API data source metadata
    # ----------------------------------------------------------
    API_SOURCE = {
        "name": "MPLADS MP Summary API",
        "url": "https://api.empoweredindian.in",
        "endpoint": "/api/summary/mps?page=1&limit=800",
        "granularity": "MP/constituency-level summary",
        "cache_timestamp": "2026-08-31T16:21:02.406Z",
    }
