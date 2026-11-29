"""
MPLADS Intelligence & Monitoring Platform
Database Connection and Helper Utilities

This module provides:
  - get_db()       : returns a database connection
  - init_db()      : creates all tables from schema.sql
  - query_db()     : runs a SELECT and returns rows as dicts
  - execute_db()   : runs INSERT / UPDATE / DELETE
"""

import sqlite3
from pathlib import Path

# Config is one level up from database/
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from config import Config


# ------------------------------------------------------------------
# get_db()
# Returns a fresh SQLite connection.
# row_factory = sqlite3.Row means every row behaves like a dict,
# so we can write row["mp_name"] instead of row[1].
# ------------------------------------------------------------------
def get_db():
    conn = sqlite3.connect(str(Config.DATABASE_PATH))
    conn.row_factory = sqlite3.Row  # access columns by name
    conn.execute("PRAGMA journal_mode=WAL")  # safer concurrent reads
    conn.execute("PRAGMA foreign_keys=ON")   # enforce FK constraints
    return conn


# ------------------------------------------------------------------
# init_db()
# Reads schema.sql and runs every CREATE TABLE / CREATE INDEX statement.
# Safe to call repeatedly — all statements use IF NOT EXISTS.
# ------------------------------------------------------------------
def init_db():
    schema_path = Path(__file__).parent / "schema.sql"

    if not schema_path.exists():
        raise FileNotFoundError(f"Schema file not found: {schema_path}")

    conn = get_db()
    with conn:
        with open(schema_path, "r", encoding="utf-8") as f:
            conn.executescript(f.read())

    conn.close()
    print(f"Database initialised at: {Config.DATABASE_PATH}")


# ------------------------------------------------------------------
# query_db()
# Runs a SELECT statement and returns a list of dicts.
#
# Usage:
#   rows = query_db("SELECT * FROM mp_records WHERE state = ?", ["Odisha"])
# ------------------------------------------------------------------
def query_db(sql, args=(), one=False):
    conn = get_db()
    cur = conn.execute(sql, args)
    rows = cur.fetchall()
    conn.close()

    # Convert sqlite3.Row objects to plain dicts for JSON serialisation
    result = [dict(row) for row in rows]
    if one:
        return result[0] if result else None
    return result


# ------------------------------------------------------------------
# execute_db()
# Runs an INSERT / UPDATE / DELETE and commits the change.
# Returns the lastrowid (useful after INSERT).
# ------------------------------------------------------------------
def execute_db(sql, args=()):
    conn = get_db()
    with conn:
        cur = conn.execute(sql, args)
        last_id = cur.lastrowid
    conn.close()
    return last_id


# ------------------------------------------------------------------
# executemany_db()
# Bulk-insert a list of rows efficiently.
# ------------------------------------------------------------------
def executemany_db(sql, rows):
    conn = get_db()
    with conn:
        conn.executemany(sql, rows)
    conn.close()
