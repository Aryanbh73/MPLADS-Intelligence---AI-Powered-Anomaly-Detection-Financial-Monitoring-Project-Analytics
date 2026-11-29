# MPLADS Intelligence & Monitoring Platform
# tests/conftest.py
#
# Shared pytest configuration.
# Marks tests that require the Flask server as "live" so they
# can be skipped cleanly when the server is not running.

import pytest
import requests


def pytest_configure(config):
    config.addinivalue_line(
        "markers",
        "live: requires a running Flask backend on localhost:5000"
    )


def pytest_collection_modifyitems(config, items):
    """
    Auto-mark test_api.py tests as 'live'.
    If the server is not reachable, skip them with a clear message.
    """
    server_up = False
    try:
        r = requests.get("http://localhost:5000/api/health", timeout=3)
        server_up = r.status_code == 200
    except Exception:
        pass

    skip_live = pytest.mark.skip(reason="Flask backend not running (start with: python backend/app.py)")

    for item in items:
        if "test_api" in item.nodeid:
            item.add_marker(pytest.mark.live)
            if not server_up:
                item.add_marker(skip_live)
