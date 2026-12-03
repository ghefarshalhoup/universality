#!/usr/bin/env python3
"""Serve the Werkstatt gallery locally. Standard library only.

    python scripts/serve.py                          # http://localhost:8000/app/
    python scripts/serve.py --media ~/UniversalityMedia --port 8080

The repository root is served as-is (so the app can read knowledge/ and
creative/). Requests to /media/... are answered from the external media folder,
which stays outside Git.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import os
import posixpath
import urllib.parse
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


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

    def log_message(self, fmt: str, *args) -> None:  # quieter console
        if "404" in (args[1] if len(args) > 1 else ""):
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
        print("No media folder given: the gallery will show procedural sketches only.")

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
