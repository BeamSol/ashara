"""Reset the database to seed data only. Run: python -m seed.reset
Owner: E2 (partner row) and E3 (channels, accounts, posts)."""
import os

from app import config, db


def main() -> None:
    if os.path.exists(config.DB_PATH):
        os.remove(config.DB_PATH)
    db.init_db()
    # TODO E2: insert the demo partner row. TODO E3: insert seed channels/accounts.
    print(f"reset {config.DB_PATH}")


if __name__ == "__main__":
    main()
