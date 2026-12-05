"""SQLite schema and helpers. Tables follow the data model in CLAUDE.md."""
import sqlite3
from contextlib import contextmanager

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY,
  receipt_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('web','ussd','shield')),
  reporter_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('sale','blackmail')),
  channel TEXT,
  text TEXT,
  image_sha256 TEXT,
  crop BLOB,
  prev_hash TEXT,
  hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('mobile','bank')),
  value TEXT UNIQUE NOT NULL,
  provider TEXT
);
CREATE TABLE IF NOT EXISTS report_accounts (
  report_id INTEGER NOT NULL REFERENCES reports(id),
  account_id INTEGER NOT NULL REFERENCES accounts(id),
  PRIMARY KEY (report_id, account_id)
);
CREATE TABLE IF NOT EXISTS cases (
  id INTEGER PRIMARY KEY,
  account_id INTEGER UNIQUE NOT NULL REFERENCES accounts(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN
    ('open','ready','approved','sent','confirmed','not_confirmed','rejected')),
  level TEXT NOT NULL DEFAULT 'low' CHECK (level IN ('low','medium','high','confirmed')),
  approved_at TEXT,
  approved_by TEXT,
  sent_at TEXT,
  file_sha256 TEXT
);
CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  api_key_hash TEXT NOT NULL,
  webhook_url TEXT,
  webhook_key TEXT,
  public_key TEXT
);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY,
  case_id INTEGER NOT NULL REFERENCES cases(id),
  partner_id INTEGER NOT NULL REFERENCES partners(id),
  decision TEXT NOT NULL CHECK (decision IN ('confirmed','not_confirmed','need_more')),
  action_taken TEXT,
  note TEXT,
  decided_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fingerprints (
  id INTEGER PRIMARY KEY,
  owner_key TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('photo','phone')),
  code TEXT NOT NULL,
  created_at TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY,
  fingerprint_id INTEGER NOT NULL REFERENCES fingerprints(id),
  chat_id TEXT,
  chat_title TEXT,
  poster_id TEXT,
  at TEXT NOT NULL,
  report_id INTEGER REFERENCES reports(id)
);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(config.DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def get_db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(SCHEMA)


def now() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def sha256_hex(s) -> str:
    import hashlib
    if isinstance(s, str):
        s = s.encode()
    return hashlib.sha256(s).hexdigest()
