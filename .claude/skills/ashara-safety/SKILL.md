---
name: ashara-safety
description: Do-no-harm and privacy checklist for Ashara. Use before any commit that touches stored data, uploads, logging, the Telegram bot, partner calls or demo data, and whenever asked to review safety.
---

# Ashara safety check

Safety, privacy and do-no-harm carry 30% of the judging score and matter more
than any feature. Run this list against the change in front of you and report
each line as pass, fail or not applicable, with the file and line for any fail.
Fix fails before committing. If a fail cannot be fixed now, say so plainly.

## Images

- [ ] No code path uploads a Shield photo. Search for `FormData`, `fetch(`,
      `multipart` and `upload` in Shield pages and confirm only the code is sent.
- [ ] The person check runs in the browser only: the model is fetched from `/models`,
      the small copy is emptied after the check, and the body is still only
      {owner_key, kind, code, checked}.
- [ ] Pages are still served with `Content-Security-Policy: connect-src 'self'`
      (`server/app/main.py`), so nothing can be sent to another server.
- [ ] `ASHARA_DEMO_KEYS` is off (absent or empty) for anything but a test with synthetic data:
      while it is 1, `/api/demo/keys` shows the desk keys to anyone with the address.
- [ ] The bot holds image bytes in memory only: no `open(..., 'wb')`, no temp
      files, no logging of bytes, no forwarding.
- [ ] The service rejects any crop larger than the configured limit and has no
      endpoint that accepts a full screenshot.
- [ ] No page, alert or admin view displays a matched image.

## People

- [ ] No table or log holds a reporter's name, phone number or IP address.
      USSD numbers are salted-hashed before any other use.
- [ ] Access logs are off or stripped of IPs for reporter routes.
- [ ] Alerts and attempt logs are returned only for the caller's own owner_key.
- [ ] Partner routes return only cases for that partner's provider.

## Process

- [ ] A report alone changes nothing visible to anyone but reviewers.
- [ ] Cases with level `low` are never sent to a partner.
- [ ] The bank warning depends on status `confirmed`, not `approved`.
- [ ] Nothing renders a public list of accounts, channels or people.
- [ ] No text tells a person to contact, confront or pay a seller.

## Secrets and data

- [ ] No token, API key or private key in the repo, in page source or in logs.
- [ ] Only numbers from `server/seed/` appear in code, tests, fixtures and screenshots.
- [ ] Sample images are harmless stand-ins (for example a coffee cup).

## Interface

- [ ] Quick exit is present and works on every reporter page.
- [ ] Browser tab titles are neutral (no "abuse", "blackmail", "leak").
- [ ] Nothing is written to localStorage beyond the random reporter/owner key, the
      language choice and the light/dark choice (`ashara_theme`); the vault uses IndexedDB and only encrypted blobs.

## Honest limits to state, not hide

When writing README or pitch text, keep these visible: the "no copy" path means
the bot briefly handles an image; a browser-held reporter key can be reset; the
hash chain is only tamper-evident if its end value is shared with a partner; no
provider has agreed to integrate; the fallback fingerprint is weak against cropping.
