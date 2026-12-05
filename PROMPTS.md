# Prompts to paste into Claude Code

Setup once per laptop:

1. Unzip this kit into the root of the repo so that `CLAUDE.md` and `.claude/skills/`
   sit at the top level. Commit them.
2. Put the implementation plan PDF in `docs/`.
3. Optional but recommended: install Anthropic's frontend-design plugin inside
   Claude Code with `/plugin install frontend-design@claude-plugins-official`.
   If that command is not recognised in your version, open `/plugin` and look for
   it in the official marketplace. The project skill `ashara-design` works without it.
4. Start Claude Code in the repo root and paste the kickoff prompt, then your role prompt.

Check the hackathon rules on AI coding tools and on bringing prepared material
before using this.

---

## Kickoff prompt (everyone, first message of the session)

```
Read CLAUDE.md and the four skills in .claude/skills/ fully before doing anything.
Then, without writing code yet:
1. Tell me in five lines what Ashara is and which story must work end to end.
2. List the ten safety rules in your own words, one line each.
3. Tell me which files I own (I am {E1|E2|E3|E4|E5}) and which I must not edit.
4. Ask me anything that is unclear.
From now on: plan before multi-file work, run what you build and report what you
actually observed, keep commits small, and stop and tell me if a request would
break a safety rule or the API contract.
```

---

## E1: Trace front-end (report, status, vault, crop)

```
I am E1. Build the reporter pages in plain HTML, CSS and vanilla JS.
Use the ashara-design skill before any markup and ashara-copy for every string.

Order of work:
1. static/css/tokens.css and base.css from ashara-design, including the tibeb band
   and the quick-exit control. Show me a screenshot of an empty page at 360px
   before going further.
2. pages/report.html: paste box, sale or blackmail choice, channel name. On
   "Check details" run static/js/extract.js (E3 provides it; stub it until then)
   and show the found account, provider and price as editable lines. "Send report"
   posts to /api/report and shows the receipt as the ticket stub.
3. pages/status.html: receipt code in, status out, in plain words.
4. Language switch reading static/texts.json (am, om, ti, en; fall back to am).
5. Vault: "Keep this screenshot safe" -> PIN -> encrypt with WebCrypto as
   described in CLAUDE.md -> IndexedDB. A vault view lists items by date and
   fingerprint, unlocks with the PIN, and has "Delete everything".
6. Optional crop: draw the screenshot on a canvas, drag a rectangle, preview,
   attach only if the switch is on. Off by default.

Rules: the screenshot never leaves the page unless she turns on the crop switch,
and then only the crop. Compute image_sha256 in the browser. Generate a random
reporter_key once and keep it in localStorage. Every page under 150 KB.
After each numbered step, open the page, test it at 360x640, and tell me what you saw.
```

## E2: Trace back-end (service, partner loop, USSD)

```
I am E2. I own app/main.py, db.py, routes_trace.py, routes_partner.py and routes_ussd.py.

Order of work:
1. FastAPI app serving pages/ and static/, SQLite tables from CLAUDE.md, a seed
   partner row, and seed/reset. Run it and curl a health route.
2. POST /api/report (re-run extract() server-side, normalise accounts, chain hash,
   receipt code), GET /api/status/{code}, GET /api/graph. Test with curl using
   seed data and show me the JSON.
3. GET /api/queue with levels, approve and reject. On approve: build the case
   JSON, seal it with PyNaCl for the partner, push the HMAC-signed alert to the
   partner webhook (for the demo, a route in this same service that feeds /provider).
4. Partner API: alerts, case file, decision, watchlist. A decision of "confirmed"
   sets status confirmed and updates what /api/status returns.
5. POST /ussd in Africa's Talking format (CON/END) with the menu in CLAUDE.md,
   reading its text from static/texts.json, plus pages/phone.html: a feature-phone
   prop that posts to /ussd.
6. Reject oversized crops. Turn off IP logging on reporter routes.

Write tests for levels, the hash chain and the 3-reporter threshold. Run the
ashara-safety skill before each commit. Tell E5 when main.py is ready to include
routes_shield.py; do not edit that file yourself.
```

## E3: Trace data and dashboards (extraction, map, review, provider, bank)

```
I am E3. I own app/extract.py, static/js/extract.js, seed/, and the pages
/review, /provider and /bank.

Order of work:
1. seed/: four invented channels, two invented accounts in the agreed fake
   range, and posts.csv with at least 15 synthetic posts (Amharic, Latin-script
   Amharic, English) and the expected account and price for each. Never use a
   number outside the fake range.
2. extract.py per CLAUDE.md, with a test that prints "N of M correct" on posts.csv.
   Then the same rules in extract.js with the same test cases. Show me both scores.
3. pages/review.html: vis-network map from /api/graph (vendored, no CDN), styled
   per ashara-design, refreshing every 5 seconds; queue as a real table with level,
   counts, status, Approve and Reject.
4. pages/provider.html: incoming alerts, open a case (decrypt with the demo
   partner key), buttons Confirmed / Not confirmed / Need more with an action field.
5. pages/bank.html: a deliberately different-looking third-party app. Transfer
   form; on Send, fetch the watchlist, fingerprint the typed account in the
   browser, and show the warning from ashara-copy if it is listed.

Use ashara-design for all three pages (dense, table-first, no stat tiles) and
ashara-copy for every label. After each step, open the page and describe what you see.
```

## E4: Shield bot (Guard)

```
I am E4. I own bot/guard.py and app/fingerprint.py.

Order of work:
1. A python-telegram-bot v20+ bot that starts, reads its token from the
   environment, and logs (without content) when it sees a photo or text in the
   test group. Confirm it is an admin with delete permission.
2. app/fingerprint.py: try pdqhash first. If it does not install or run within
   30 minutes, implement the 256-bit difference hash from CLAUDE.md with Pillow.
   Expose fingerprint(bytes) -> 64 hex chars and distance(a, b) -> int, and one
   config value naming the method. Agree the method with E5 before continuing.
3. Test: fingerprint the stand-in photo and its resized, compressed and lightly
   cropped copies; print the distances; propose a threshold.
4. on_photo: download the largest size to memory, fingerprint, call
   /api/shield/match; on a hit delete the message, send the one-line notice from
   ashara-copy, and call /api/shield/attempt with the caption as pay_line.
5. on_text: run extract(); if the text contains a protected phone number, delete
   it; else if it has an account and a price, POST /api/report with source "shield".
6. If time allows: private-chat "no copy" path (fingerprint, delete the message,
   register the code) and "share my contact" to register her own number.

Never write image bytes to disk or logs. Run the ashara-safety skill before each
commit. After step 4, post a matching and a non-matching photo in the group and
tell me exactly what happened to each.
```

## E5: Shield web and service

```
I am E5. I own app/routes_shield.py and the pages /shield and /shield/alerts.

Order of work:
1. Fingerprint in the browser. Try pdq-wasm first; if it does not work on a phone
   browser within 30 minutes, implement the 256-bit difference hash from CLAUDE.md
   on a 17x16 canvas. Agree the method with E4, then fingerprint the same test
   photo on both sides and compare by distance, not equality. Show me the two
   codes and the distance.
2. routes_shield.py: fingerprint (5 per owner per day), match (bit distance under
   the configured threshold), attempt (creates a Trace report when pay_line holds
   an account and a price), alerts (only for the caller's owner_key).
3. pages/shield.html per ashara-design: one action, "Choose a photo". After
   fingerprinting show "Photo sent: 0 bytes" and "Code sent: 32 bytes" with the
   code in four groups, and the fixed sentence from ashara-copy. Must work offline
   until the send step.
4. pages/shield_alerts.html: text-only list of blocked attempts, newest first.
5. A small "what was sent" panel on /shield that prints the exact JSON body of the
   request, so judges can see no image left the phone.
6. If time allows: withdraw a fingerprint; mock marketplace upload page that
   rejects a protected photo using the same match call.

The photo must never be placed in a fetch body, FormData or URL. Run the
ashara-safety skill before each commit and the ashara-demo-check skill at 12:00,
13:00 and 14:30.
```

---

## Useful follow-up prompts

- Design pass: `Use ashara-design. Screenshot /{page} at 360x640 and 1280x800, list every "tell to avoid" you can see, fix them, and show me before and after.`
- Copy pass: `Use ashara-copy. List every user-facing string on /{page} with its key, flag any that break the rules, and fix them in texts.json.`
- Safety pass: `Use ashara-safety on the whole repo and give me the pass/fail table.`
- Checkpoint: `Use ashara-demo-check and run the chain now. Stop at the first failure.`
- README: `Update README.md: three commands to run, the demo steps, and the real / mocked / not built table from the current state of the code. Do not describe anything as working unless you ran it in this session.`
