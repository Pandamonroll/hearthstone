from __future__ import annotations

import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


HOST = "127.0.0.1"
PORT = 8000
BLIZZARD_HOST = "https://hearthstone.blizzard.com"
ALLOWED_SITE_LOCALES = {"en-us", "ja-jp"}
ALLOWED_LOCALES = {"en_US", "ja_JP"}


class ProxyHandler(SimpleHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path.startswith("/proxy/cards"):
            self.handle_cards_proxy()
            return

        if self.path == "/favicon.ico":
            self.send_response(HTTPStatus.NO_CONTENT)
            self.end_headers()
            return

        super().do_GET()

    def handle_cards_proxy(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        query = urllib.parse.parse_qs(parsed.query)

        site_locale = query.get("siteLocale", [""])[0]
        locale = query.get("locale", [""])[0]
        page = query.get("page", ["1"])[0]
        page_size = query.get("pageSize", ["450"])[0]
        game_mode = query.get("gameMode", ["battlegrounds"])[0]

        if site_locale not in ALLOWED_SITE_LOCALES or locale not in ALLOWED_LOCALES:
            self.send_json({"error": "Unsupported locale."}, status=HTTPStatus.BAD_REQUEST)
            return

        upstream_url = (
            f"{BLIZZARD_HOST}/{site_locale}/api/cards?"
            + urllib.parse.urlencode(
                {
                    "gameMode": game_mode,
                    "locale": locale,
                    "pageSize": page_size,
                    "page": page,
                }
            )
        )

        request = urllib.request.Request(
            upstream_url,
            headers={
                "Accept": "application/json",
                "User-Agent": "hearthstone-local-proxy/1.0",
            },
        )

        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                body = response.read()
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            self.send_json(
                {"error": "Blizzard API error.", "status": error.code, "detail": detail},
                status=HTTPStatus.BAD_GATEWAY,
            )
            return
        except urllib.error.URLError as error:
            self.send_json(
                {"error": "Could not reach Blizzard API.", "detail": str(error.reason)},
                status=HTTPStatus.BAD_GATEWAY,
            )
            return

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_json(self, payload: dict, status: HTTPStatus) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    with ThreadingHTTPServer((HOST, port), ProxyHandler) as server:
        print(f"Serving on http://{HOST}:{port}")
        server.serve_forever()


if __name__ == "__main__":
    main()
