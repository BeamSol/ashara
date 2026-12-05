---
name: ashara-demo-check
description: End-to-end demo verification for Ashara. Use at each checkpoint (12:00, 13:00, 14:30), before recording the video, and whenever asked "does the demo work".
---

# Ashara demo check

Run the real thing. Do not reason about whether it should work. For each step,
perform it (curl, the page, or the bot) and record what happened. Report a short
table: step, expected, observed, pass or fail. Stop at the first fail in the
"never cut" chain and say exactly what broke.

## Before starting

1. Run `cd server && .venv/bin/python -m seed.reset` so the database holds only seed data.
2. Confirm the service answers on its local address and through the tunnel.
3. Confirm the bot is running and is an admin in the test group.

## The chain (never cut)

| # | Step | Expected |
|---|---|---|
| 1 | Fingerprint the stand-in photo on `/shield` | A 64-character code; network log shows only JSON, no image |
| 2 | Post a resized or compressed copy in the test group with a caption containing a seed account and a price | Message deleted within about 3 seconds; group sees the one-line notice |
| 3 | Open `/shield/alerts` with the same owner key | One attempt listed with time and group |
| 4 | Open `/review` | The seed account appears on the map linked to the group; a report with source `shield` exists |
| 5 | Send two more reports for the same account from different reporter keys (web and `/phone`) | Receipt codes returned; account becomes `ready` |
| 6 | Approve the case | Status `sent`; an alert appears in `/provider` |
| 7 | In `/provider`, open the case and choose Confirmed | Case file decrypts and is readable; status `confirmed` |
| 8 | On `/bank`, enter the account and an amount | Warning banner shown; a clean seed account shows none |
| 9 | Check `/status` with a receipt code from step 5 | Shows `confirmed` |

## Also check when built

- Vault: lock a screenshot, reload, unlock with the PIN; a wrong PIN is refused.
- Cropped upload: an oversized crop is rejected by the service.
- Languages: switch all three on `/` and `/shield`; nothing overflows at 360px.
- Quick exit: works from every reporter page.
- Airplane mode: `/shield` still produces a code offline.

## Numbers to capture for the deck

Seconds from posting to removal; how many of the edited test copies matched;
extraction accuracy on `server/seed/posts.csv`; bytes sent when fingerprinting; seconds
from approval to the provider alert.

## Finish

Run the `ashara-safety` checklist once on the current state, then reset the seed
data so the next run starts clean.
