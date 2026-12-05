# Gasha

Shield stops a private photo from spreading; Trace follows the money behind
leaked-image channels and blackmail. One FastAPI service serves the API and all pages.

## Run (three commands)

```
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m seed.reset
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log
```

`--no-access-log` keeps client IPs out of the logs (safety rule 4). Copy
`.env.example` to `.env` for the bot token and salts.

Tests: `.venv/bin/pip install pytest && .venv/bin/pytest`

## Demo steps

See `.claude/skills/gasha-demo-check/SKILL.md` (the chain, steps 1 to 9).

## What is real, mocked, not built

| Part | State |
|---|---|
| Service skeleton, schema, health route | Real |
| Report, status, vault, crop (E1) | Not built |
| Trace API, partner loop, USSD (E2) | Not built |
| Extraction, seed data, review/provider/bank pages (E3) | Not built |
| Guard bot, Python fingerprint (E4) | Not built |
| Shield page and API (E5) | Not built |
| Translations am / om / ti | Not written (English only, marked for review) |

## Honest limits

The "no copy" path means the bot briefly handles an image; a browser-held
reporter key can be reset; the hash chain is only tamper-evident if its end
value is shared with a partner; no provider has agreed to integrate; the
fallback fingerprint is weak against cropping.
