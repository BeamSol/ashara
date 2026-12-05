"""Build the Vercel folder: the static pages from web/out, plus a vercel.json that forwards the
service's paths to the backend (this laptop's ngrok tunnel) and sends the same safety headers
the Python service sends. Usage (from the repo root):
    python3 deploy/vercel/make.py https://<backend-address>
then:  cd deploy/vercel/site && npx vercel deploy --prod
"""
import json, shutil, sys
from pathlib import Path

backend = sys.argv[1].rstrip("/")
root = Path(__file__).resolve().parents[2]
site = Path(__file__).resolve().parent / "site"
shutil.rmtree(site, ignore_errors=True)
shutil.copytree(root / "web" / "out", site)

API = ["/api/:p*", "/partner/:p*", "/demo-partner/:p*", "/demo-bank/:p*", "/ussd"]
config = {
    "cleanUrls": True,           # /report serves report.html
    "trailingSlash": False,
    "rewrites": [{"source": s, "destination": backend + s} for s in API],
    "headers": [
        # Same as server/app/main.py: the browser refuses any fetch, upload or beacon to another
        # server, so a photo chosen on /shield cannot leave the phone (safety rule 1).
        {"source": "/(.*)", "headers": [
            {"key": "Content-Security-Policy", "value": "connect-src 'self'; form-action 'self'"},
            {"key": "Referrer-Policy", "value": "no-referrer"},
            {"key": "Cache-Control", "value": "no-cache"}]},
        {"source": "/_next/static/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=31536000, immutable"}]},
        {"source": "/models/(.*)", "headers": [{"key": "Cache-Control", "value": "public, max-age=2592000"}]},
    ],
}
(site / "vercel.json").write_text(json.dumps(config, indent=2))
print(f"wrote {site} -> backend {backend}")
