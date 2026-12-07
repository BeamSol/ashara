<div align="center">

# Ashara · አሻራ

**Stop a private photo from spreading. Follow the money behind it.**

Ashara (“fingerprint” in Amharic) protects women in Ethiopia from leaked private images and blackmail.

![FastAPI](https://img.shields.io/badge/FastAPI-Python-A8326E?style=flat-square)
![Next.js](https://img.shields.io/badge/Next.js-static%20export-6E54C8?style=flat-square)
![Telegram](https://img.shields.io/badge/Telegram-bot%20%2B%20Mini%20App-A8326E?style=flat-square)
![USSD](https://img.shields.io/badge/USSD-*888%23-6E54C8?style=flat-square)
![Languages](https://img.shields.io/badge/am%20·%20om%20·%20ti%20·%20en-4%20languages-A8326E?style=flat-square)

<img src="docs/screenshots/banner.png" alt="Ashara on a phone: home, protect a photo, check a report, and the bank warning" width="100%">

</div>

---

## The problem

In Ethiopia, a woman’s private photo can be posted in Telegram groups, sold with “pay to see
more” and used to blackmail her. She cannot stop the copies, and nobody follows the payment
account printed on the post.

## What we built

Two tools that share one service:

| | |
|---|---|
| **🛡️ Shield** stops the photo | She turns her photo into a short fingerprint code **on her own phone**. Guard, our Telegram bot in protected groups, fingerprints every posted photo in memory and deletes any that match. The photo itself never leaves her phone. |
| **💸 Trace** stops the payment | Anyone can anonymously report the payment account behind a leaked-image channel or a blackmail demand. When 3 different people report it, a reviewer approves it and the payment provider confirms it. A bank app then warns people before they pay that account. |
| **🔗 The link** | When Guard deletes a post with a “pay here” line, that line becomes a Trace report automatically. |

## Screenshots

All screenshots come from the running prototype with seed data only. Every number shown is in the
synthetic demo range.

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/landing.png" alt="Landing page" width="260"><br><b>Home</b><br><sub>The two ways in, and a quick exit on every page</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/shield.png" alt="Protect a photo" width="260"><br><b>Shield</b> · <code>/shield</code><br><sub>The fingerprint is made on the phone; only the code is sent</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/report.png" alt="Report a payment account" width="260"><br><b>Report</b> · <code>/report</code><br><sub>Paste the post; Ashara reads the account and price</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/status.png" alt="Check a report" width="260"><br><b>Check a report</b> · <code>/status</code><br><sub>Track a report by receipt code, no account needed</sub></td>
    <td align="center"><img src="docs/screenshots/phone.png" alt="USSD phone" width="260"><br><b>USSD</b> · <code>/phone</code><br><sub>Report from a basic phone: dial *888#</sub></td>
    <td align="center"><img src="docs/screenshots/bank.png" alt="Bank warning" width="260"><br><b>Partner bank</b> · <code>/bank</code><br><sub>A warning before money goes to a confirmed account</sub></td>
  </tr>
</table>

**Staff and partner tools**

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/screenshots/review.png" alt="Reviewer queue and map"><br><b>Review queue and map</b> · <code>/review</code><br><sub>Cases need 3 reporters before a person can approve them</sub></td>
    <td align="center" width="50%"><img src="docs/screenshots/provider.png" alt="Payment provider console"><br><b>Provider console</b> · <code>/provider</code><br><sub>Signed alerts and sealed case files, confirmed by the provider</sub></td>
  </tr>
</table>

The same pages open inside Telegram as a **Mini App** from the bot’s `/start` and menu button
(see [Telegram bot and Mini App](#telegram-bot-and-mini-app)).

## Safe by design

| Ashara never… | How |
|---|---|
| sees her photo | The fingerprint is computed in the browser. 0 bytes of the photo are sent, only a 32-byte code. The browser blocks requests to any other server (`connect-src 'self'`). |
| shows a matched image to anyone | Groups and admins see one line of text. Nobody reviews an image. |
| names a reporter | No accounts, no names, no IP logging. USSD phone numbers are salted-hashed on arrival. |
| acts on one report | A case needs 3 different reporters **and** a human approval. A warning appears only after the provider confirms. |
| publishes anything | No public list of accounts, channels or people. |
| traps a visitor | Every Ashara page has a quick exit (also Escape twice) and a neutral tab title. |

## How it works

```mermaid
flowchart LR
    A[Her phone<br/>photo → code] -->|32-byte code| S[(Ashara service)]
    G[Guard bot<br/>in Telegram groups] -->|match?| S
    G -->|"pay here" line| T[Trace report]
    W[Web report] --> T
    U[USSD *888#] --> T
    T -->|3 reporters| R[Human reviewer]
    R -->|sealed case file<br/>+ signed webhook| P[Payment provider]
    P -->|confirmed| B[Bank watchlist<br/>warns before paying]
```

## Quick start

Requires Python 3.11+ and Node 20+. All three commands run inside `server/`:

```bash
cd server && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && (cd ../web && npm install && npm run build)
.venv/bin/python -m seed.reset
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log
```

Then open <http://localhost:8000>. To use the settings in `server/.env` (for example the tester
keys), start the server with `set -a; . ./.env; set +a` first.

- **Keys.** `seed.reset` prints four keys and writes them to `server/instance/secrets.json`, which
  git ignores. You need the **reviewer key** for `/review`. On `/provider`, a case appears only for
  the provider of its account: sign in with the **provider API key** (Demo mobile money) for
  `0900 …` numbers, or the **bank API key** (Sample Bank) for `1000 …` bank accounts. Run the reset
  again at any time to wipe the data and make new keys.
- **Tester hub (`/demo`).** Every page with one line on what it does, the demo story in order, the
  demo numbers and, while `ASHARA_DEMO_KEYS=1` is set, the staff keys with “Open signed in”
  buttons. Anyone with the address can then open the staff tools, so **remove it before any real use**.
- **Rebuild** the pages with `npm run build` in `web/` after changing anything in `web/` or
  `server/texts.json`. For hot reload, keep uvicorn running and use `cd web && npm run dev`, then
  open port 3000 (API calls pass through to port 8000).
- **Phones.** Put a tunnel in front of port 8000. All URLs in the pages are relative.
- **Tests.** In `server/`: `.venv/bin/pip install pytest && .venv/bin/pytest` (16 tests). In `web/`:
  `npm run test:extract`.

### Telegram bot and Mini App

Guard runs in a second terminal, also in `server/`:

```bash
cp .env.example .env    # put the bot token from BotFather in it
set -a; . ./.env; set +a; .venv/bin/python -m bot.guard
```

In BotFather, turn privacy mode off (`/setprivacy` → Disable). Add the bot to the test group as an
admin with “Delete messages”, then send `/ashara_check` in the group to confirm it can delete.

**Mini App.** Start a tunnel (`ngrok http 8000`), put its https address in `server/.env` as
`ASHARA_PUBLIC_URL`, and restart Guard. In a private chat with the bot, `/start` and the menu
button open Shield, Report and Check inside Telegram. The pages drop Telegram’s launch data (which
includes the person’s Telegram identity) on arrival and never send it. “Leave this page” closes the
Mini App. On free ngrok, Telegram shows ngrok’s “Visit site” notice once per device.

### Live deployment

| Part | Address | Host |
|---|---|---|
| Pages | https://ashara-pi.vercel.app | Vercel, builds `web/` on every push to `main` |
| Service (API) | https://ashara-api-production.up.railway.app | Railway, runs `server/` on every push to `main` |

Open the pages address. [`web/vercel.json`](web/vercel.json) forwards `/api`, `/partner`,
`/demo-partner`, `/demo-bank` and `/ussd` to the Railway service and sends the same safety headers
as the service (the browser refuses any call to another server). If the service address changes,
change it there and push.

Railway service settings: root directory `/server`; start command
`[ -f instance/secrets.json ] || python -m seed.reset; uvicorn app.main:app --host 0.0.0.0 --port $PORT --no-access-log`;
health check `/api/health`; variables `ASHARA_USSD_SALT` (random), `ASHARA_DEMO_KEYS` (`1` shows desk
keys on `/demo`), `PYTHON_VERSION=3.13`. The disk is not kept: each redeploy starts again from seed
data (synthetic numbers only) with new demo keys. The Guard bot is not hosted: run it locally with
`ASHARA_API` set to the service address. [`render.yaml`](render.yaml) holds the same setup for Render.

To put the pages in front of another backend instead (for example a laptop tunnel),
`python3 deploy/vercel/make.py https://<backend-address>` builds `deploy/vercel/site/`, then
`cd deploy/vercel/site && npx vercel deploy --prod`.

## Demo walkthrough

The one story that works end to end on real phones:

1. On a phone, open `/shield`, tap **Choose a photo** and pick a consenting team member’s own
   photo (the person check refuses objects such as the old coffee-cup stand-in). The page shows
   “Photo sent: 0 bytes” and “Code sent: 32 bytes”. **What was sent** shows the exact request body.
2. In the test group, post the same photo (Telegram recompresses it) with the caption
   `Pay to see more: 300 birr telebirr 0900 000 001`. Guard deletes it and posts one line.
3. On the same phone, open `/shield/alerts`: “1 attempt to post your photo was blocked.”
4. Open `/review`: 0900 000 001 appears on the map, linked to the group, from `shield`.
5. Send two more reports for 0900 000 001: one on `/report` and one on `/phone`
   (`*888#`, then 1, 1, the number, a channel name). The row turns **ready**.
6. Press **Approve**. The case shows **sent**, and `/provider` shows the alert with
   “signature verified”.
7. In `/provider`, press **Open case** (the sealed file is decrypted with the partner key), then
   **Confirmed**.
8. On `/bank`, send to 0900 000 001: the warning appears. Send to 0900 000 050 (a clean seed
   account): no warning.
9. On `/status`, enter the receipt code from step 5: “The provider confirmed this account.”

## Pages

| Path | Who uses it |
|---|---|
| `/` | Landing page: what Ashara does, the two ways in, what it never does |
| `/report` | Report an account. Also holds the screenshot vault and the optional crop |
| `/status` | Check a report by its receipt code |
| `/shield` | Protect a photo or a phone number |
| `/shield/alerts` | See blocked attempts (only this phone’s owner key) |
| `/phone` | Feature-phone prop for the USSD menu (dial `*888#`) |
| `/review` | Reviewer: queue and map (needs the reviewer key) |
| `/provider` | Payment provider console (needs the provider API key) |
| `/bank` | Mock third-party bank app |
| `/demo` | Tester hub: every page, the demo story and (if enabled) the staff keys |

## Under the hood

**Shield**
- **Fingerprint:** greyscale, resize to 17×16, compare each pixel with its right neighbour →
  256 bits → 64 hex characters. The browser and the bot use the same method, set by one config value.
- **Person check:** before making a code, `/shield` runs a small pose model (MoveNet Lightning,
  about 4.6 MB, loaded only after a photo is picked) on the phone. It needs a head, both shoulders
  or both hips. A cup, a letter, a cat or a hand holding an object is refused. “This photo shows me”
  still protects it, marked as unchecked: a reviewer sees “no person found” at its first removal,
  and one admin mark pauses it.
- **Offline proof:** the checker is cached when `/shield` opens, so a person can turn on airplane
  mode and still fingerprint a photo. The code is sent when the phone is back online.
- **Misuse limits:** Ashara cannot check that a photo is private, because it never sees it. So:
  Guard never removes posts by group admins; every removal notice has a “Not a private image
  (admins only)” button that turns the code off in that group, and marks from two groups pause it
  everywhere; a code that spreads to 5 posters in 3 groups goes to a reviewer (counts only); codes
  lapse after 90 days unless renewed.

**Trace**
- **Extraction:** Ethiopian mobile numbers, 10–16 digit bank accounts, prices and provider names
  in Latin and Ethiopic script, with the same rules in Python and TypeScript. The report page always
  shows what it found and lets the person correct it.
- **Levels:** under 3 reporters is `low` and never sent; 6+ reporters, 3+ channels or any blackmail
  report is `high`; otherwise `medium`; `confirmed` once the provider confirms.
- **Hash chain:** `hash = sha256(prev_hash + canonical_json(report))`, so the record is tamper-evident.
- **Case file:** a JSON summary sealed to the partner’s public key (PyNaCl SealedBox), announced by
  an HMAC-SHA256-signed webhook.
- **Watchlist:** partners download hashes of confirmed accounts and check on their own side.
- **Vault:** screenshots can be locked in the browser with a PIN (PBKDF2 200k → AES-GCM 256, IndexedDB).
  No server call.

**Stack:** one FastAPI + SQLite service serves the API, USSD and the pages. The pages are a
Next.js app (TypeScript, Tailwind CSS v4) built as a static export. The Telegram bot uses
python-telegram-bot. No CDNs and no web fonts over the network.

```
server/   Python service: FastAPI app, Guard bot, seed data, tests, texts.json
web/      Next.js pages (TypeScript, Tailwind CSS v4), built to web/out
deploy/   Optional Vercel build of the pages
docs/     Pitch deck, demo video, screenshots
```

## Results (measured)

| Measure | Result |
|---|---|
| Photo bytes sent when fingerprinting | **0** (32-byte code, about 140 bytes of JSON) |
| Payment lines extracted correctly (`server/seed/posts.csv`) | **18 / 18**, in Python and in JS |
| Guard’s decision time for a photo (fingerprint, match, attempt, report) | **0.2 s** on a laptop, not counting Telegram |
| Approval to provider alert | Immediate (same service) |
| Browser vs Python on the same file | 16 bits apart |

Fingerprint distance to the original (match under 45 bits, from `server/tests/test_fingerprint.py`):

| Copy | Bits | |
|---|---|---|
| Brighter | 11 | ✅ caught |
| Telegram-like 1280px, quality 80 | 17 | ✅ caught |
| Resized 50% | 21 | ✅ caught |
| JPEG quality 60 | 31 | ✅ caught |
| 2.5% crop per side | 37 | ✅ caught |
| JPEG quality 50 and below | 49+ | ❌ missed |
| 5% crop per side or more | 52+ | ❌ missed |
| Unrelated photos | 155–205 | far from any match |

## What is real, mocked and not built

| Part | State |
|---|---|
| Shield fingerprint in the browser, offline until send, “what was sent” panel | ✅ Real, tested in Chrome, including offline |
| On-phone person check before a photo code is made | ✅ Real, tested on 9 photos: hand holding a camera, cup, cat and coffee refused; full person, face close-up, shoulders without face, mirrored and sideways pass |
| Shield API: fingerprint (5 per owner per day), match, attempt, alerts, withdraw | ✅ Real |
| Protect my phone number, and Guard deleting messages that contain it | ✅ Real, logic tested |
| Guard decisions: fingerprint in memory, match, delete, notice, attempt, report | ✅ Real, tested against the service |
| Guard talking to Telegram, Mini App | ✅ Written; needs a bot token and a test group |
| Report page: extraction, correction, receipt, first aid for blackmail | ✅ Real |
| Vault, optional crop (under 60 KB) | ✅ Real |
| Trace: hash chain, levels, 3-reporter threshold, queue, map, approve or reject | ✅ Real |
| Sealed case file and HMAC-signed webhook | ✅ Real crypto |
| Payment provider and bank backends | 🟡 Mocked inside this service (`/demo-partner/*`, `/demo-bank/*`) |
| USSD | 🟡 Real Africa’s Talking request format; the phone is a web prop, not a live short code |
| Amharic, Afaan Oromoo, Tigrinya | 🟡 AI-drafted; **every string needs a native speaker’s check** (`"_review": true` in `server/texts.json`) |
| PDQ fingerprint (stronger against crops and compression) | ⚪ Not built; both sides use the difference hash |
| Private-chat “no copy” path in Guard | ⚪ Not built |

Page weight is about 200 KB gzipped per page, over the 150 KB target (React and the Next.js router
alone are about 155 KB). The team accepted this when it chose Next.js.

## Privacy and safety notes

- No route accepts an image except the optional crop, and that is capped at 60 KB.
- Reporter keys, owner keys and USSD phone numbers are stored only as hashes. USSD numbers get a
  salted HMAC on arrival.
- Access logging is disabled in code (`server/app/main.py`), so no IP address is logged.
- Reviewer and partner keys sit in `sessionStorage` for one tab. `localStorage` holds only the
  reporter key, the owner key, the language and the light or dark choice.
- Only Guard can call match or attempt or send `shield` reports, and alerts come back only for the
  same owner key.
- Every number in the repo is in the fake range (`server/seed/FAKE_RANGE.md`);
  `server/tests/test_fake_range.py` fails on any other.
- The mock bank has no quick-exit button on purpose: it plays a third party’s app.

## Honest limits

- In groups, Guard handles each posted image in memory to fingerprint it. A “no copy” path for
  private chats would do the same and is not built.
- A browser-held reporter key can be reset, so one person can count as several reporters. The
  human review step is the check on that.
- The hash chain is only tamper-evident if its end value is shared with a partner. The case file
  carries it.
- No provider or bank has agreed to integrate yet. Both are mocked here.
- The difference hash is weak against cropping and heavy compression (see the results).
- The watchlist and the phone-number code are unsalted SHA-256. Ethiopian mobile numbers are a
  small space, so anyone holding a hash can recover the number by trying them all.
- Amharic and Tigrinya drafts mostly use masculine “you” forms. A native speaker should choose forms
  that fit a woman reader, or a polite neutral form.

## Landing photos

The landing page shows two pictures the team supplied (`web/public/img/scene-1.jpg`, a woman
surrounded by phones filming her, and `scene-2.jpg`, a woman in a habesha kemis reporting a
blackmail message). The team holds their source and the right to use them; if either shows a real
person, keep that person’s written agreement. They are cropped to 1200 × 800, saved without
metadata and served by the same service. To change one, replace the file with the same name, strip
metadata first (from `server/`:
`.venv/bin/python -c "from PIL import Image, ImageOps; ImageOps.exif_transpose(Image.open('in.jpg')).convert('RGB').save('scene-1.jpg', quality=75)"`),
and rebuild.

## Team

Built in one day by **Ariyam Yilma, Beamlak Kagnew, Beamlak Solomon, Eleni Andualem and Arsema
Haileyesus**.

| Role | Owns |
|---|---|
| E1 | Report, status, vault, crop |
| E2 | `main.py`, `db.py`, Trace, partner and USSD routes, `/phone`, `/demo` |
| E3 | Extraction, seed data, `/review`, `/provider`, `/bank` |
| E4 | Guard bot (`server/bot/guard.py`), fingerprint (`server/app/fingerprint.py`) |
| E5 | Shield routes, `/shield`, `/shield/alerts` |

The pitch deck and the demo video are in [`docs/`](docs/).
