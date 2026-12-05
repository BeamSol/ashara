"""App creation and router includes. Owner: E2."""
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import db, routes_partner, routes_shield, routes_trace, routes_ussd

# Safety rule 4: no IP addresses in logs, even if uvicorn is started without --no-access-log.
logging.getLogger("uvicorn.access").disabled = True

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "pages"

app = FastAPI(title="Gasha", docs_url=None, redoc_url=None)

app.include_router(routes_trace.router)
app.include_router(routes_partner.router)
app.include_router(routes_ussd.router)
app.include_router(routes_shield.router)

app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")

# path -> file in pages/ (table in CLAUDE.md)
PAGE_FILES = {
    "/": "report.html",
    "/status": "status.html",
    "/phone": "phone.html",
    "/review": "review.html",
    "/provider": "provider.html",
    "/bank": "bank.html",
    "/shield": "shield.html",
    "/shield/alerts": "shield_alerts.html",
}


db.init_db()


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


def _page_route(filename: str):
    def serve():
        path = PAGES / filename
        if not path.exists():
            raise HTTPException(404, f"{filename} not built yet")
        return FileResponse(path)
    return serve


for _path, _file in PAGE_FILES.items():
    app.add_api_route(_path, _page_route(_file), methods=["GET"], include_in_schema=False)
