# Fake number range (the only numbers allowed in this repo)

Every phone or account number in code, tests, seed data, screenshots and docs
must come from this range. Nothing else. `tests/test_fake_range.py` enforces it.

| Type | Range | Written | Normalised |
|---|---|---|---|
| Mobile | 0900 000 001 to 0900 000 099 | 0900 000 001 | +251900000001 |
| Bank account | 1000 0000 0000 01 to 1000 0000 0000 99 (14 digits) | 1000 0000 0000 01 | 10000000000001 |
| Telegram channel | @ashara_demo_a, @ashara_demo_b, ... (prefix `@ashara_demo_`) | @ashara_demo_a | never looked up on Telegram |

Help lines in the fixed copy (7711, 991) are short codes, not in scope.
