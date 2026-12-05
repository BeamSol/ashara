# Ashara: project brief for Claude Code

You are helping a team of five engineers build a working prototype in one day
(build window 10:15 to 16:15, feature freeze 14:30). Read this whole file before
writing code. When this file and a request conflict, ask.

## What we are building

Ashara (አሻራ, "fingerprint"; renamed from Gasha on 2026-12-05) protects women from online
abuse in Ethiopia. Two modules share one service.

- **Shield** stops a private photo from spreading. A woman turns her photo into a
  fingerprint code on her own phone. A Telegram bot ("Guard") in protected groups
  fingerprints every posted photo, and removes any that match. The photo itself is
  never uploaded.
- **Trace** follows the money. Anyone can anonymously report the payment account
  printed on a leaked-image channel or in a blackmail demand. Trace links accounts
  to channels, a human reviewer approves a case, the payment provider confirms it,
  and a partner bank app warns people before they send money to that account.
- **The link:** when Guard removes a post that contains a "pay here" line, it sends
  that line to Trace as a report.

The one story that must work end to end on real phones:
Hana fingerprints her photo -> her ex posts a copy in a group with "pay to see
more" -> Guard removes it and tells her -> the payment line appears on the Trace
map -> more reports push it over the threshold -> reviewer approves -> provider
confirms -> the mock bank shows a warning.

## Safety rules (never break these, never "simplify" them away)

1. A photo chosen on the Shield page never leaves the browser. Only the code is sent.
2. The service never stores an image from Shield. The bot fingerprints in memory.
3. Nobody reviews a matched image. Groups and admins see one line of text only.
4. Reporters are anonymous: no accounts, no names, no stored phone numbers or IPs.
   USSD phone numbers are salted-hashed immediately and the original discarded.
5. A single report triggers nothing. A case needs 3 different reporter keys AND a
   human approval. A warning appears only after the provider marks it confirmed.
6. Nothing is published: no public lists of accounts, channels or people.
7. Trace never tells anyone to contact or pay a seller.
8. All demo data is synthetic. Use the fake account range in `server/seed/` only. Never
   put a real-looking phone or account number in code, tests, screenshots or docs.
9. Every page has a quick-exit control and shows a neutral title in the browser tab.
10. If a request would weaken any rule above, stop and say so.

## Stack

- One Python service: FastAPI + SQLite (`sqlite3` or SQLModel, keep it simple).
  It serves the API and all pages.
- Pages: a Next.js app (App Router, TypeScript, Tailwind CSS v4) in `web/`, built as a
  **static export** (`output: "export"`) into `web/out/`, which FastAPI serves. One
  service, one address, relative URLs. No server components that need a Node server,
  no CDN links, no web fonts over the network. (Changed on 2026-12-05 at the team's
  request; this replaces "plain HTML, no build step, no Tailwind".)
- Tailwind's default palette is removed in `web/app/globals.css`: only the Ashara tokens
  exist as colours (`bg-ink`, `text-ink-2`, `border-line`, `bg-saffron`, ...).
- Libraries allowed: next, react, tailwindcss, vis-network (map), PyNaCl (case encryption),
  python-telegram-bot v20+ (Guard), Pillow, requests, python-multipart,
  @tensorflow/tfjs-core, -converter, -backend-webgl, -backend-cpu (the on-phone person
  check on /shield, 2026-12-05).
  Ask before adding anything else.
- Fingerprint: PDQ if `pdq-wasm` (browser) and `pdqhash` (Python) both work;
  otherwise the 256-bit difference hash described below on both sides. The browser
  and the bot must use the same method. Read the method from one config value.

## Repository layout

```
server/                # the Python service (run everything here)
  app/
    main.py            # app creation, router includes, serves ../web/out (owner: E2 only)
    db.py              # tables, helpers
    extract.py         # payment-line extraction (owner: E3)
    routes_trace.py    # reports, status, graph, queue, cases (E2)
    routes_partner.py  # partner API, webhook, watchlist (E2)
    routes_ussd.py     # /ussd (E2)
    routes_shield.py   # fingerprint, match, attempt, alerts (E5)
    fingerprint.py     # Python fingerprint + distance (E4)
  bot/guard.py         # Telegram bot (E4)
  seed/                # synthetic channels, accounts, posts, reset script
  tests/
  texts.json           # every user-facing string (copied into web/lib at build)
web/                   # the pages (Next.js static export into web/out)
  app/                 # routes, one folder per page
  components/          # page views (ReportView, ShieldView, ...) and shared chrome
  lib/                 # extract.ts, fingerprint.ts, vault.ts, i18n.tsx, ashara.ts
  tests/               # extract_js_test.mjs
docs/                  # implementation plan PDF, README assets
```

## Data model

- `reports`: id, receipt_code, created_at, source (web|ussd|shield), reporter_key,
  kind (sale|blackmail), channel, text, image_sha256, crop (optional small image),
  prev_hash, hash
- `accounts`: id, type (mobile|bank), value (normalised), provider
- `report_accounts`: report_id, account_id
- `cases`: id, account_id, status (open|ready|approved|sent|confirmed|not_confirmed|rejected),
  level (low|medium|high|confirmed), approved_at, approved_by, sent_at, file_sha256
- `partners`: id, name, provider, api_key_hash, webhook_url, webhook_key, public_key
- `decisions`: id, case_id, partner_id, decision, action_taken, note, decided_at
- `fingerprints`: id, owner_key, kind (photo|phone), code, created_at, active, status (on|paused),
  renewed_at, flagged_at, reviewed_at
- `disputes`: id, fingerprint_id, attempt_id, chat_id, at (a group admin marked a removal as a mistake)
- `attempts`: id, fingerprint_id, chat_id, chat_title, poster_id, at, report_id

## API contract (do not rename without telling the team)

Reporter and reviewer:
- `POST /api/report` {source, kind, channel, text, accounts[], prices[], image_sha256, crop?, reporter_key} -> {receipt_code}
- `GET /api/status/{code}` -> received | under review | sent to provider | confirmed | closed
- `GET /api/channel/check?u=` -> {username, exists: true|false|null, kind}: the server reads t.me/<name>;
  web reports store the channel as `@username` and are refused if Telegram says it does not exist
  (null = could not check, allowed). Demo channels are `@ashara_demo_*`, never looked up.
- `GET /api/graph` -> {nodes[], edges[]}
- `GET /api/queue` -> accounts with reports, reporters, channels, level, status
- `POST /api/case/{id}/approve` and `/reject`
- `POST /ussd` (form: sessionId, phoneNumber, text) -> plain text starting CON or END

Partner (API key header on every call):
- webhook push to partner on approval: case id, account, kind, level, counts; HMAC-SHA256 signature in `X-Ashara-Signature`
- `GET /partner/v1/alerts?since=`
- `GET /partner/v1/cases/{id}/file` -> case file sealed to the partner public key (PyNaCl SealedBox)
- `POST /partner/v1/cases/{id}/decision` {decision: confirmed|not_confirmed|need_more, action_taken, note}
- `GET /partner/v1/watchlist` -> [{account_sha256, level}] for confirmed accounts

Shield:
- `POST /api/shield/fingerprint` {owner_key, kind, code} -> {id} (max 5 per owner per day)
- `POST /api/shield/match` {kind, code} -> {match, id}
- `POST /api/shield/attempt` {fingerprint_id, chat, poster, pay_line?} -> {id}; creates a Trace report when a pay line is present
- `GET /api/shield/alerts?owner_key=` -> time and group only
- `POST /api/shield/fingerprint/{id}/renew` {owner_key} -> {expires_at}; `GET /api/shield/mine` adds expires_at, status
- `POST /api/shield/match` also takes optional `chat`: codes an admin there disputed do not match
- `POST /api/shield/dispute` {attempt_id, chat} (guard key) -> {off_in_group, disputed_groups, paused}
- `GET /api/shield/review`, `POST /api/shield/code/{id}/pause|resume` (reviewer key): counts only

Shield misuse limits (2026-12-05; the server never sees the photo, so it cannot check that a photo
is private): codes lapse after 90 days unless renewed; Guard never removes posts by group admins;
an admin can mark a removal as a mistake (the code is then off in that group, and marks from 2
groups pause it); 5 posters in 3 groups flags a code for a reviewer, who sees counts only. Spread
alone never pauses a code, because a real leak spreads too.

Person check (2026-12-05): before making a code, /shield runs MoveNet Lightning, a pose model
(8-bit weights in `web/public/models/movenet_lightning`, served at `/models`, about 4.6 MB, loaded
only after a photo is picked), on a small copy of the photo, in the browser. It passes a photo
showing 2 head points, both shoulders or both hips. A plain person detector (COCO-SSD) was tried
first and dropped: it called a hand holding an object a person. No person: the page refuses (a
cup, a letter, a hand holding something) but offers "This photo shows me". Such codes are stored `checked = 0`
(`POST /api/shield/fingerprint` takes `checked`): flagged for a reviewer at their first removal,
and one group's admin mark pauses them. The photo still never leaves the browser.

## Core logic

- **Extraction** (`extract.py`): strip spaces, dashes and dots between digits; find
  Ethiopian mobiles `(?:\+?251|0)?([79]\d{8})` and normalise to `+251XXXXXXXXX`;
  find 10 to 16 digit account numbers that are not mobiles; prices followed by
  birr/br/etb or the Amharic word; provider keywords in Latin and Ethiopic script.
  The same rules exist in `web/lib/extract.ts`. The report page always shows what
  it found and lets the person correct it before sending.
- **Levels**: confirmed -> `confirmed`; fewer than 3 reporter keys -> `low` (never
  sent); 6+ reporters or 3+ channels or any blackmail report -> `high`; else `medium`.
- **Hash chain**: `hash = sha256(prev_hash + canonical_json(report))`.
- **Case file**: JSON summary (account, counts, linked channels, payment lines,
  image fingerprints, chain start and end, what is not included, requested action),
  sealed with the partner's public key.
- **Watchlist**: partners download fingerprints of confirmed accounts and check on
  their side. The mock bank does the same in the browser.
- **Fallback fingerprint**: greyscale, resize to 17x16 bilinear, compare each pixel
  with its right neighbour -> 256 bits -> 64 hex chars. Match when the bit distance
  is under the configured threshold (PDQ 31; fallback start at 25 and tune on test copies).
- **Vault** (browser only): PBKDF2 (200k, SHA-256) from PIN -> AES-GCM 256;
  store {salt, iv, data, sha256} in IndexedDB. No server call.
- **Guard bot**: on photo -> download largest size to memory -> fingerprint ->
  `/api/shield/match` -> on hit delete the message, post "A protected image was
  removed by Ashara.", call `/api/shield/attempt` with the caption. On text ->
  extract; if it contains a protected phone number, delete; else if it has an
  account and a price, `POST /api/report` with source `shield`.

## Pages

| Page | Path | Owner |
|---|---|---|
| Landing page | `/` | E1 |
| Report (with optional crop and vault) | `/report` | E1 |
| Status by receipt code | `/status` | E1 |
| Fake phone for USSD | `/phone` | E2 |
| Reviewer dashboard (map + queue) | `/review` | E3 |
| Provider console | `/provider` | E3 |
| Mock bank | `/bank` | E3 |
| Shield (fingerprint a photo, add my number) | `/shield` | E5 |
| Shield alerts | `/shield/alerts` | E5 |
| Tester hub (every page, demo keys if `ASHARA_DEMO_KEYS=1`, demo story) | `/demo` | E2 |

## How to work

- Use plan mode first for any task touching more than two files. Keep plans short.
- Build the smallest thing that works, run it, then improve. No speculative abstractions.
- After each feature: run the service, exercise the feature (curl or the page), and
  report what you actually saw. Never claim something works without running it.
- Write tests only where they pay today: `extract()` against `server/seed/posts.csv`,
  level rules, fingerprint distance on the test copies, hash chain.
- Commit small and often with plain messages. Never commit tokens or keys; read
  them from environment variables and keep `.env` in `.gitignore`.
- Stay inside your owner's files. If you need a change in someone else's file,
  write the exact change needed and stop.
- Use relative URLs everywhere so the tunnel address can change.
- Keep `README.md` current: three commands to run, demo steps, and the table of
  what is real, what is mocked and what is not built.
- When unsure between two designs, pick the one that is easier to demo and say why.

## Skills in this repo

Project skills live in `.claude/skills/`. Use them:
- `ashara-design` before creating or restyling any page.
- `ashara-copy` whenever you write text a person will read, in any language.
- `ashara-safety` before every commit that touches data, uploads, logs or the bot.
- `ashara-demo-check` at each checkpoint (12:00, 13:00, 14:30) and before recording.

If the `frontend-design` skill is installed, follow its process too; where it and
`ashara-design` differ, `ashara-design` wins because it holds this project's decisions.
