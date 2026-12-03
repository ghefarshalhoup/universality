#!/usr/bin/env python3
"""Serve the Werkstatt gallery locally. Standard library only.

    py scripts/serve.py                          # http://localhost:8000/app/
    py scripts/serve.py --media D:\\UniversalityMedia --port 8080

The repository root is served as-is (so the app can read knowledge/ and
creative/). Requests to /media/... are answered from the external media folder,
which stays outside Git.

Two small save endpoints let the light table keep or drop candidates:
    POST /api/promote   {"ids": [...], "approve": false}
    POST /api/dismiss   {"ids": [...], "reason": "..."}
Each write is validated; if the data contract breaks, the files are restored.
Only requests from this page are accepted (they must carry X-Universality: 1,
which a foreign website cannot send without a CORS preflight we never answer).
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import posixpath
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
import collect  # noqa: E402
import validate  # noqa: E402

WRITE_LOCK = threading.Lock()
GUARDED_FILES = [collect.ASSETS, collect.CANDIDATES]


def guarded_write(action):
    """Run action(); validate; restore the files if the contract breaks."""
    with WRITE_LOCK:
        before = {p: p.read_text(encoding="utf-8") if p.exists() else None for p in GUARDED_FILES}
        try:
            result = action()
        except ValueError as exc:
            return 400, {"ok": False, "error": str(exc)}
        _, report = validate.run_checks()
        if report.errors:
            for p, text in before.items():
                if text is None:
                    p.unlink(missing_ok=True)
                else:
                    p.write_text(text, encoding="utf-8")
            return 409, {"ok": False, "error": "The change would break the data contract; nothing was saved.",
                         "details": report.errors[:10]}
        return 200, {"ok": True, "result": result}


class Handler(http.server.SimpleHTTPRequestHandler):
    media_dir: Path | None = None

    def translate_path(self, path: str) -> str:
        parsed = urllib.parse.urlsplit(path).path
        parsed = posixpath.normpath(urllib.parse.unquote(parsed))
        if parsed.startswith("/media/") and self.media_dir is not None:
            rel = parsed[len("/media/"):]
            target = (self.media_dir / rel).resolve()
            # Never serve anything outside the media folder.
            if self.media_dir.resolve() in target.parents or target == self.media_dir.resolve():
                return str(target)
            return str(self.media_dir / "__forbidden__")
        return super().translate_path(path)

    def end_headers(self) -> None:
        # Always fresh data while you edit the JSON files.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self) -> None:
        if self.headers.get("X-Universality") != "1":
            return self._json(403, {"ok": False, "error": "Requests must come from the Werkstatt page."})
        try:
            length = min(int(self.headers.get("Content-Length", "0")), 100_000)
            body = json.loads(self.rfile.read(length) or b"{}")
            ids = body.get("ids")
            if not isinstance(ids, list) or not ids or not all(isinstance(i, str) for i in ids):
                raise ValueError("Send a non-empty list of candidate ids.")
        except (ValueError, json.JSONDecodeError) as exc:
            return self._json(400, {"ok": False, "error": str(exc)})

        route = urllib.parse.urlsplit(self.path).path
        if route == "/api/promote":
            code, payload = guarded_write(lambda: collect.promote_ids(ids, bool(body.get("approve"))))
        elif route == "/api/dismiss":
            reason = body.get("reason") if isinstance(body.get("reason"), str) else None
            code, payload = guarded_write(lambda: collect.dismiss_ids(ids, reason))
        else:
            code, payload = 404, {"ok": False, "error": "Unknown endpoint."}
        self._json(code, payload)

    def log_message(self, fmt: str, *args) -> None:  # quieter console
        if self.command == "POST" or "404" in (args[1] if len(args) > 1 else ""):
            super().log_message(fmt, *args)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--media", type=str, default=os.environ.get("UNIVERSALITY_MEDIA"),
                        help="External media folder (or set UNIVERSALITY_MEDIA).")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    if args.media:
        media = Path(args.media).expanduser()
        if not media.is_dir():
            raise SystemExit(f"Media folder not found: {media}")
        Handler.media_dir = media
        print(f"Media folder: {media}")
    else:
        print("No media folder given: local images will not show (remote candidates still do).")

    handler = functools.partial(Handler, directory=str(ROOT))
    url = f"http://localhost:{args.port}/app/"
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as httpd:
        print(f"Werkstatt running at {url}  (Ctrl+C to stop)")
        if not args.no_browser:
            try:
                webbrowser.open(url)
            except Exception:
                pass
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
