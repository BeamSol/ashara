"""Shared settings. One place for values every module must agree on."""
import os

DB_PATH = os.environ.get("GASHA_DB", "gasha.db")

# "pdq" or "dhash". Browser (E5) and bot (E4) must use the same method.
FINGERPRINT_METHOD = os.environ.get("GASHA_FP_METHOD", "dhash")
# Match when bit distance is under this. PDQ: 31. dhash: start at 25, tune on test copies.
MATCH_THRESHOLD = {"pdq": 31, "dhash": 25}[FINGERPRINT_METHOD]

FINGERPRINTS_PER_OWNER_PER_DAY = 5
CROP_MAX_BYTES = 60_000      # reject larger crops; no endpoint takes a full screenshot
REPORTERS_FOR_CASE = 3       # distinct reporter keys before a case can be "ready"

USSD_SALT = os.environ.get("GASHA_USSD_SALT", "dev-only-salt")
