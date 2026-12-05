"""App creation and router includes. Owner: E2."""
import logging
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi import Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import config, db, routes_partner, routes_shield, routes_trace, routes_ussd

# Safety rule 4: no IP addresses in logs, even if uvicorn is started without --no-access-log.
logging.getLogger("uvicorn.access").disabled = True

ROOT = Path(__file__).resolve().parent.parent
# The pages are a Next.js static export in ../web: build with `cd web && npm run build`.
WEB = ROOT.parent / "web" / "out"

app = FastAPI(title="Ashara", docs_url=None, redoc_url=None)
app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def privacy_headers(request, call_next):
    resp = await call_next(request)
    # The browser itself refuses any fetch, upload or beacon to another server, so no page
    # (nor the person-check model, nor any library) can send anything outside Ashara.
    resp.headers["Content-Security-Policy"] = "connect-src 'self'; form-action 'self'"
    resp.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/models/"):
        # keep the checker on the phone, so the person check also works with the internet off
        resp.headers["Cache-Control"] = "public, max-age=2592000"
    elif resp.headers.get("content-type", "").startswith("text/html"):
        # pages: always ask the server, so phones and Telegram show the latest build
        resp.headers["Cache-Control"] = "no-cache"
    return resp

app.include_router(routes_trace.router)
app.include_router(routes_partner.router)
app.include_router(routes_ussd.router)
app.include_router(routes_shield.router)

if (WEB / "_next").is_dir():
    app.mount("/_next", StaticFiles(directory=WEB / "_next"), name="next")
if (WEB / "models").is_dir():
    # The on-phone person check (Shield). Weights only: the photo is checked in the browser.
    app.mount("/models", StaticFiles(directory=WEB / "models"), name="models")
if (WEB / "img").is_dir():
    # Landing-page photos: team members who agreed in writing (see README). Optional.
    app.mount("/img", StaticFiles(directory=WEB / "img"), name="img")

PAGE_PATHS = ["/", "/report", "/status", "/phone", "/review", "/provider", "/bank", "/shield", "/shield/alerts", "/demo"]

db.init_db()


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.get("/api/demo/keys", include_in_schema=False)
def demo_keys(response: Response) -> dict:
    """Desk keys for testers, shown on /demo and the sign-in screens. Only while ASHARA_DEMO_KEYS=1:
    with it on, anyone who has the address can open /review and /provider. Off by default."""
    if os.environ.get("ASHARA_DEMO_KEYS") != "1":
        raise HTTPException(404, "Demo keys are off.")
    import json
    response.headers["Cache-Control"] = "no-store"
    s = json.loads(config.SECRETS_PATH.read_text())
    return {"reviewer": s["reviewer_key"],
            "partners": [{"name": "Demo mobile money", "key": s["partners"]["mobile"]["api_key"], "accounts": "0900 ... numbers"},
                         {"name": "Sample Bank", "key": s["partners"]["bank"]["api_key"], "accounts": "1000 ... bank accounts"}]}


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
