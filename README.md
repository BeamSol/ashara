# Ashara

Ashara protects women in Ethiopia from private images being spread and from
blackmail. It has two parts that share one service:

- **Shield**: a woman turns her photo into a short code on her own phone. Guard, a
  Telegram bot in protected groups, removes any posted photo that matches. The photo
  itself never leaves her phone.
- **Trace**: anyone can anonymously report the payment account behind a leaked-image
  channel or a blackmail demand. When 3 different people report it, a reviewer
  approves it and the payment provider confirms it. A bank app can then warn people
  before they pay that account.

When Guard removes a post with a "pay here" line, that line becomes a Trace report.

## Folders

```
server/   Python service: FastAPI app, Guard bot, seed data, tests, texts.json
web/      Next.js pages (TypeScript, Tailwind CSS v4), built to web/out
```

The server serves the built pages, the API and USSD at one address, so phones and the
tunnel need only one link.

## Run (three commands)

```
cd server && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && (cd ../web && npm install && npm run build)
.venv/bin/python -m seed.reset
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --no-access-log
```

To use the settings in `server/.env` (for example the tester keys below), start the server with
`set -a; . ./.env; set +a` first.

**Tester hub (`/demo`).** Every page with one line on what it does, the demo story in order, the
demo numbers, and the staff keys with "Open signed in" buttons. It is linked from every footer,
from the desk sidebar ("Tester hub"; on phones a bottom tab bar), and from the bot's `/start`.
The keys appear (there and as "Sign in as ..." buttons on `/review` and `/provider`) only while
`ASHARA_DEMO_KEYS=1` is in `server/.env`: then anyone with the address can open the staff tools,
so remove it before any real use.

All three run inside `server/`. Run `npm run build` in `web/` again after changing
anything in `web/` or `server/texts.json`. To work on the pages with hot reload, keep
uvicorn running and use `cd web && npm run dev`, then open port 3000 (it passes API calls
through to port 8000).

`seed.reset` prints four keys and writes them to `server/instance/secrets.json`, which git
ignores. You need the **reviewer key** for `/review`. On `/provider`, a case
appears only for the provider of its account: sign in with the **provider API key** (Demo mobile
money) for `0900 ...` numbers, or the **bank API key** (Sample Bank) for `1000 ...` bank accounts.
"Switch provider" goes back to the sign-in. Run the reset again at any time to wipe the data and make new keys.

Guard (the Telegram bot) runs in a second terminal, also in `server/`:

```
cp .env.example .env    # put the bot token from BotFather in it
set -a; . ./.env; set +a; .venv/bin/python -m bot.guard
```

In BotFather, turn privacy mode off (`/setprivacy` -> Disable). Add the bot to the test
group as an admin with "Delete messages", then send `/ashara_check` in the group to
confirm it can delete.

For phones, put a tunnel in front of port 8000. All URLs in the pages are relative.

**Telegram Mini App.** Start a tunnel (`ngrok http 8000`), put its https address in `server/.env`
as `ASHARA_PUBLIC_URL`, and restart Guard. In a private chat with the bot, `/start` and the menu
button open Shield, Report and Check inside Telegram. The pages drop Telegram's launch data (which
includes the person's Telegram identity) on arrival and never send it; "Leave this page" closes the
Mini App. On free ngrok, Telegram shows ngrok's "Visit site" notice once per device.

**Misuse limits.** Ashara cannot check that a protected photo is private, because it never sees
the photo. Instead: Guard never removes posts by group admins; every removal notice has a
"Not a private image (admins only)" button that turns that code off in the group, and marks from
two groups pause the code everywhere; a code that spreads to 5 posters in 3 groups appears on
`/review` under "Photo codes to check" (counts only) for a person to pause or keep; codes lapse
after 90 days unless the owner renews them on `/shield`.

**Person check.** Before making a code, `/shield` looks for a person in the photo with a small
pose model (MoveNet Lightning) that runs on the phone (about 4.6 MB from `/models`, downloaded once,
only after a photo is picked). It needs a head, both shoulders or both hips. A cup, a letter, a cat
or a hand holding an object is refused. "This photo shows me" still protects it, marked as
unchecked: a reviewer sees "no person found" at its first removal, and one admin mark pauses it.
The page shows each step and the 17x16 grey grid the code is made from; only the code is sent.
For the demo, protect a consenting team member's own photo: the stand-in cup is now refused.

**Offline proof.** The checker downloads when `/shield` opens (and is cached for 30 days), so a
person can open the page, turn on airplane mode, and still fingerprint a photo; the code is sent
when the phone is back online. Every page is served with `Content-Security-Policy: connect-src
'self'`, so the browser itself blocks any request to a server other than Ashara's (tested: a fetch
and a beacon to an outside address were both blocked).

Tests: in `server/`, `.venv/bin/pip install pytest && .venv/bin/pytest` (16 tests); in `web/`,
`npm run test:extract`.

## Pages

| Path | Who uses it |
|---|---|
| `/` | Landing page: what Ashara does, the two ways in, what it never does |
| `/report` | Report an account. Also holds the screenshot vault and the optional crop |
| `/status` | Check a report by its receipt code |
| `/shield` | Protect a photo or a phone number |
| `/shield/alerts` | See blocked attempts (only this phone's owner key) |
| `/phone` | Feature-phone prop for the USSD menu (dial `*888#`) |
| `/review` | Reviewer: queue and map (needs the reviewer key). Staff pages share a sidebar |
| `/provider` | Payment provider console (needs the provider API key) |
| `/bank` | Mock third-party bank app |

## Demo steps (the chain)

1. On a phone, open `/shield`, tap **Choose a photo** and pick the stand-in
   (`server/tests/fixtures/standin_cup.jpg`, a coffee cup). The page shows "Photo sent: 0 bytes"
   and "Code sent: 32 bytes". **What was sent** shows the exact request body.
2. In the test group, post the same photo (Telegram recompresses it) with the caption
   `Pay to see more: 300 birr telebirr 0900 000 001`. Guard deletes it and posts one line.
3. On the same phone, open `/shield/alerts`: "1 attempt to post your photo was blocked."
4. Open `/review`: 0900 000 001 appears on the map, linked to the group, from `shield`.
5. Send two more reports for 0900 000 001: one on `/report` and one on `/phone`
   (`*888#`, then 1, 1, the number, a channel name). The row turns **ready**.
6. Press **Approve**. The case shows **sent**, and `/provider` shows the alert with
   "signature verified".
7. In `/provider`, press **Open case** (the sealed file is decrypted with the partner
   key), then **Confirmed**.
8. On `/bank`, send to 0900 000 001: the warning appears. Send to 0900 000 050 (a clean
   seed account): no warning.
9. On `/status`, enter the receipt code from step 5: "The provider confirmed this account."

## What is real, mocked, not built

Last verified in this session through the real pages in headless Chrome and with curl
(details below).

| Part | State |
|---|---|
| Shield fingerprint in the browser, offline until send, "what was sent" panel | Real, tested in Chrome, including offline |
| On-phone person check (MoveNet body points) before a photo code is made | Real, tested in Chrome on 9 photos: hand holding a camera, cup, cat, coffee refused; full person, face close-up, shoulders without face, mirrored, sideways pass. Override sends `checked: false` |
| Shield API: fingerprint (5 per owner per day), match, attempt, alerts, withdraw | Real |
| Protect my phone number (SHA-256 of the number) and Guard deleting messages that contain it | Real, logic tested |
| Guard bot decisions: fingerprint in memory, match, delete, notice, attempt, report | Real, tested against the service without Telegram |
| Guard talking to Telegram | Written, **not run here**: needs a bot token and a test group |
| Report page: extraction, correction, receipt stub, first aid for blackmail | Real |
| Vault (PBKDF2 200k + AES-GCM in IndexedDB) | Real, tested: lock, reload, wrong PIN refused, right PIN opens |
| Optional crop (off by default, under 60 KB, service rejects larger) | Real |
| Trace: hash chain, levels, 3-reporter threshold, queue, map, approve or reject | Real |
| Case file sealed to the partner (PyNaCl SealedBox), HMAC-signed webhook | Real crypto |
| Payment provider and bank backends | **Mocked** inside this service (`/demo-partner/*`, `/demo-bank/*`) |
| USSD | Real Africa's Talking request format; the phone is a web prop, not a real short code |
| Languages | English final. Amharic, Afaan Oromoo and Tigrinya drafted by Claude: **every key needs a native speaker's check** (`"_review": true` in `server/texts.json`) |
| Page weight | About 200 KB gzipped per page, over the 150 KB target: React and the Next.js router alone are about 155 KB. Accepted when the team chose Next.js |
| PDQ fingerprint | Not built; both sides use the 256-bit difference hash |
| Private-chat "no copy" path in Guard | Not built |
| Mock marketplace upload page | Not built |

## Numbers for the deck (measured)

- Extraction: 18 of 18 posts in `server/seed/posts.csv` correct, in Python and in JS.
- Fingerprint distance to the original, threshold 45 (from `server/tests/test_fingerprint.py`):
  resized 50% 21, Telegram-like 1280px q80 17, q60 31, 2.5% crop per side 37, brighter 11.
  Unrelated photos: 155 to 205. Misses: q50 and below (49+), crops of 5% or more per side (52+).
- Browser against Python on the same file: 16 bits apart. The browser's original against
  the bot's Telegram-like copy: 19 bits.
- Bytes sent when fingerprinting: 32 bytes of code (about 140 bytes of JSON). Image bytes: 0.
- Guard's decision time for a photo (fingerprint, match, attempt, report): 0.2 s on a
  laptop, not counting Telegram.
- Approval to provider alert: immediate (same service).

## Landing photos

The landing preview shows an image behind each of its four scenes. Scenes 1 and 2 are
images the team supplied; the team holds their source and the right to use them. If either
shows a real person, keep that person's written agreement. Scenes 3 and 4 are photos from
Wikimedia Commons. All four are served from `/img` by the same service (no CDN), cropped to 1200 x 800 and
re-saved without metadata. They show Habesha women (habesha kemis, netela, a Timkat
choir) cropped so that no face shows: a stranger's face must never
appear beside "a private photo", because those people never agreed to that.

| File | Scene | Photo | Author | Licence |
|---|---|---|---|---|
| `scene-1.jpg` | Shield | A woman surrounded by phones held up to film her | Ashara team (supplied 2026-12-05) | Team's own |
| `scene-2.jpg` | Receipt | A woman in a habesha kemis reporting a blackmail message | Ashara team (supplied 2026-12-05) | Team's own |
| `scene-3.jpg` | USSD | [Youth Singing Hymns for Timket](https://commons.wikimedia.org/wiki/File:Youth_Singing_Hymns_for_Timket.jpg) | Khajitdadddy | CC BY-SA 4.0 |
| `scene-4.jpg` | Bank | [Coffee ceremony, Lalibela](https://commons.wikimedia.org/wiki/File:Coffee_ceremony,_Lalibela.jpg) | Niels Van Iperen | CC BY-SA 4.0 |

The cropped copies are shared under the same licences; the page shows a credit line under
the preview. To use team photos instead, replace a file with the same name: only people who
agreed in writing, everyday scenes, never posed as a victim, no children, and update this
table and the credit line in `web/components/LandingView.tsx`. Strip metadata first, from
`server/`: `.venv/bin/python -c "from PIL import Image, ImageOps; ImageOps.exif_transpose(Image.open('in.jpg')).convert('RGB').save('scene-1.jpg', quality=75)"`.
A missing file shows the drawn scene alone.

## Safety notes

- No route accepts an image except the optional crop, and that is capped at 60 KB.
- Reporter keys, owner keys and USSD phone numbers are stored only as hashes.
  USSD numbers get a salted HMAC on arrival.
- Access logging is disabled in code (`server/app/main.py`), so no IP address is logged.
- Reviewer and partner keys sit in `sessionStorage` for one tab. `localStorage` holds
  only the reporter key, the owner key, the language and the light or dark choice.
- Guard and Shield attempts are scoped: only Guard can call match or attempt or send
  `shield` reports, and alerts come back only for the same owner key.
- Every number in the repo is in the fake range (`server/seed/FAKE_RANGE.md`).
  `server/tests/test_fake_range.py` fails on any other.
- The mock bank has no quick-exit button on purpose: it plays a third party's app.
  Every Ashara page has one, and pressing Escape twice does the same.

## Honest limits

- The "no copy" path (not built) would mean the bot briefly handles an image. In
  groups, Guard does handle each posted image in memory to fingerprint it.
- A browser-held reporter key can be reset, so one person can count as several
  reporters. The human review step is the check on that.
- The hash chain is only tamper-evident if its end value is shared with a partner.
  The case file carries it.
- No provider or bank has agreed to integrate. Both are mocked here.
- The difference hash is weak against cropping and heavy compression (see the numbers).
- The watchlist and the phone-number code are unsalted SHA-256. Ethiopian mobile numbers
  are a small space, so anyone holding a hash can recover the number by trying them all.
- Amharic and Tigrinya drafts mostly use masculine "you" forms. A native speaker should
  choose forms that fit a woman reader, or a polite neutral form.

## Team ownership

E1 report, status, vault, crop · E2 `main.py`, `db.py`, trace, partner and USSD routes, `/phone` ·
E3 extraction, seed, `/review`, `/provider`, `/bank` · E4 `server/bot/guard.py`, `server/app/fingerprint.py` ·
E5 `routes_shield.py`, `/shield`, `/shield/alerts`. See `CLAUDE.md`.
