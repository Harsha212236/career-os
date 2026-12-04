"""One-time migration: copy all data from local SQLite (career_os.db) into the
hosted PostgreSQL database given by the DATABASE_URL environment variable.

Usage (from backend/):
    set DATABASE_URL=<render-postgresql-url>
    python migrate_to_postgres.py

Run this ONCE after the Render backend + PostgreSQL are provisioned, before the
first production deploy, so all existing profile/chat/mission/resume data is preserved.
"""
import os
import sqlite3
from pathlib import Path

from sqlalchemy import create_engine, text

BASE_DIR = Path(__file__).resolve().parent
SQLITE_PATH = BASE_DIR / "career_os.db"

# Parent-first order (no real FK constraints exist, but keep it sensible).
TABLE_ORDER = [
    "profile",
    "resume",
    "chat_messages",
    "missions",
    "weekly_reviews",
    "projects",
    "project_milestones",
    "internships",
    "github_scans",
]


def normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql+psycopg2://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg2://" + url[len("postgresql://"):]
    return url


def main():
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise SystemExit(
            "DATABASE_URL environment variable is required. "
            "Set it to your Render PostgreSQL connection string and re-run."
        )

    database_url = normalize_database_url(database_url)
    pg_engine = create_engine(database_url, pool_pre_ping=True)

    # Import the app's models so Base.metadata knows every table.
    import main  # noqa: E402  (side effect: registers all SQLAlchemy models)
    main.Base.metadata.create_all(pg_engine)

    sqlite_conn = sqlite3.connect(SQLITE_PATH)
    sqlite_conn.row_factory = sqlite3.Row
    cur = sqlite_conn.cursor()

    cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    present = {row[0] for row in cur.fetchall()}
    ordered = [t for t in TABLE_ORDER if t in present] + [t for t in present if t not in TABLE_ORDER]

    total = 0
    with pg_engine.begin() as pg:
        for table in ordered:
            rows = cur.execute(f'SELECT * FROM "{table}"').fetchall()
            if not rows:
                continue
            columns = [desc[0] for desc in cur.description]
            col_list = ", ".join(f'"{c}"' for c in columns)
            placeholders = ", ".join(f":{c}" for c in columns)
            insert_sql = text(f'INSERT INTO "{table}" ({col_list}) VALUES ({placeholders})')
            pg.execute(insert_sql, [dict(row) for row in rows])
            total += len(rows)
            print(f"  {table}: {len(rows)} row(s) migrated")

    sqlite_conn.close()
    print(f"Migration complete. {total} total row(s) copied into PostgreSQL.")


if __name__ == "__main__":
    main()
