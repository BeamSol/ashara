"""Reset the database to seed data only, and make fresh demo secrets.
Run: python -m seed.reset

Seed state (all numbers from seed/FAKE_RANGE.md):
  +251900000001:  the demo account: no reports yet (Guard adds the first one)
  +251900000002:  2 reporters on @ashara_demo_a            -> low, open
  10000000000001: 4 reporters on @ashara_demo_b and _c     -> medium, ready
  +251900000003:  1 blackmail report                       -> low, open
  +251900000050:  never reported: the clean account for the bank check
"""
import base64
import json
import os
import secrets

from nacl.public import PrivateKey

from app import config, db
from app.routes_trace import create_report


def _key(prefix: str) -> str:
    return f"{prefix}-{secrets.token_urlsafe(9)}"


def make_secrets() -> dict:
    s = {"reviewer_key": _key("rv"), "guard_key": _key("gd"), "partners": {}}
    for provider, name in (("mobile", "Demo mobile money"), ("bank", "Sample Bank")):
        priv = PrivateKey.generate()
        s["partners"][provider] = {
            "name": name, "api_key": _key("pk"), "webhook_key": secrets.token_hex(16),
            "private_key": base64.b64encode(bytes(priv)).decode(),
            "public_key": base64.b64encode(bytes(priv.public_key)).decode(),
        }
    return s


SEED_REPORTS = [
    # (reporter, kind, channel, text)
    ("seed-r1", "sale", "@ashara_demo_a", "Full video 200 birr telebirr 0900 000 002"),
    ("seed-r2", "sale", "@ashara_demo_a", "VIP 250 birr, telebirr 0900000002"),
    ("seed-r3", "sale", "@ashara_demo_b", "VIP access 500 ETB. CBE account 1000 0000 0000 01"),
    ("seed-r4", "sale", "@ashara_demo_b", "Pay 500 birr to CBE 10000000000001 and DM"),
    ("seed-r5", "sale", "@ashara_demo_c", "Premium 450 br CBE 1000-0000-0000-01"),
    ("seed-r6", "sale", "@ashara_demo_c", "Join: 500 birr to 1000 0000 0000 01"),
    ("seed-r7", "blackmail", "", "Send 2000 birr to 0900 000 003 tonight or I post everything"),
]


def main() -> None:
    os.makedirs(config.SECRETS_PATH.parent, exist_ok=True)
    s = make_secrets()
    config.SECRETS_PATH.write_text(json.dumps(s, indent=1))
    os.chmod(config.SECRETS_PATH, 0o600)
    if os.path.exists(config.DB_PATH):
        os.remove(config.DB_PATH)
    db.init_db()
    with db.get_db() as conn:
        for provider, p in s["partners"].items():
            conn.execute("INSERT INTO partners (name, provider, api_key_hash, webhook_url, "
                         "webhook_key, public_key) VALUES (?,?,?,?,?,?)",
                         (p["name"], provider, db.sha256_hex(p["api_key"]),
                          f"internal:demo-partner?provider={provider}", p["webhook_key"],
                          p["public_key"]))
        conn.commit()
        for reporter, kind, channel, text in SEED_REPORTS:
            create_report(conn, source="web", kind=kind,
                          reporter_key_hash=db.sha256_hex("reporter:" + reporter),
                          channel=channel, text=text)
    print(f"reset {config.DB_PATH}")
    print(f"secrets in {config.SECRETS_PATH} (git ignores it)")
    print(f"  reviewer key       {s['reviewer_key']}   (for /review)")
    print(f"  provider API key   {s['partners']['mobile']['api_key']}   (/provider as Demo mobile money: 0900 ... numbers)")
    print(f"  bank API key       {s['partners']['bank']['api_key']}   (/provider as Sample Bank: 1000 ... accounts)")
    if os.environ.get("ASHARA_GUARD_KEY"):
        print("  guard key          from ASHARA_GUARD_KEY (not printed)")
    else:
        print(f"  guard key          {s['guard_key']}   (bot reads it from this file)")


if __name__ == "__main__":
    main()
