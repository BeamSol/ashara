"""App creation and router includes. Owner: E2."""
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import db, routes_partner, routes_shield, routes_trace, routes_ussd

# Safety rule 4: no IP addresses in logs, even if uvicorn is started without --no-access-log.
logging.getLogger("uvicorn.access").disabled = True

ROOT = Path(__file__).resolve().parent.parent
# The pages are a Next.js static export: build with `cd web && npm run build`.
WEB = ROOT / "web" / "out"

app = FastAPI(title="Gasha", docs_url=None, redoc_url=None)
app.add_middleware(GZipMiddleware, minimum_size=500)

app.include_router(routes_trace.router)
app.include_router(routes_partner.router)
app.include_router(routes_ussd.router)
app.include_router(routes_shield.router)

app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")
if (WEB / "_next").is_dir():
    app.mount("/_next", StaticFiles(directory=WEB / "_next"), name="next")

PAGE_PATHS = ["/", "/status", "/phone", "/review", "/provider", "/bank", "/shield", "/shield/alerts"]

db.init_db()


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


def _page_route(path: str):
    file = WEB / ((path.strip("/") or "index") + ".html")

    def serve():
        if not file.exists():
            raise HTTPException(404, "Pages not built yet: run `cd web && npm install && npm run build`.")
        return FileResponse(file)
    return serve


for _path in PAGE_PATHS:
    app.add_api_route(_path, _page_route(_path), methods=["GET"], include_in_schema=False)


@app.get("/{rest:path}", include_in_schema=False)
def rsc_payload(rest: str):
    """Next.js client navigation fetches small .txt RSC files next to each page."""
    if not rest.endswith(".txt"):
        raise HTTPException(404)
    file = (WEB / rest).resolve()
    if not file.is_relative_to(WEB.resolve()) or not file.is_file():
        raise HTTPException(404)
    return FileResponse(file, media_type="text/x-component")
