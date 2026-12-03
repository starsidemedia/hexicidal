"""Sign-in helpers.

TikTok and Instagram only send sign-in codes to an https address, so they go to
hexicidal.com/oauth/callback, which forwards the code to this PC on
http://127.0.0.1:8765/callback. If that hand-off fails, the page shows the code
to paste instead.
"""
from __future__ import annotations

import json
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PORT = 8765


def new_state(platform: str) -> str:
    # The site page only forwards states that start with "hexpost-".
    return f"hexpost-{platform}-{secrets.token_urlsafe(12)}"


def wait_for_code(state: str, timeout: float = 300) -> str | None:
    """Listen on 127.0.0.1:8765 for the forwarded code. None on timeout."""
    result: dict[str, str] = {}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            q = parse_qs(urlparse(self.path).query)
            ok = q.get("state", [""])[0] == state and "code" in q
            if ok:
                result["code"] = q["code"][0].split("#")[0]
            body = (
                "Signed in. You can close this tab and go back to Hexicidal Studio."
                if ok else "This sign-in link doesn't match the one Studio started. Start sign-in again."
            )
            self.send_response(200 if ok else 400)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(body.encode())

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", PORT), Handler)
    server.timeout = 1
    deadline = time.time() + timeout
    try:
        while "code" not in result and time.time() < deadline:
            server.handle_request()
    finally:
        server.server_close()
    return result.get("code")


def save_token(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2), "utf-8")
    tmp.replace(path)


def load_token(path: Path) -> dict | None:
    return json.loads(path.read_text("utf-8")) if path.exists() else None


def open_browser(url: str) -> None:
    import webbrowser

    threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
