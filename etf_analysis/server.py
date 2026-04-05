"""Local HTTP API server for dynamic ETF addition from the browser frontend."""

import json
import re
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

import requests

from etf_analysis.config import API_SERVER_PORT
from etf_analysis.scraper import fetch_holdings


def start_api_server(session: requests.Session, report_html: str) -> None:
    """Start a local API server in a background thread for the HTML frontend."""

    class _Handler(BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args: object) -> None:
            pass

        def do_GET(self) -> None:
            parsed = urlparse(self.path)
            if parsed.path in {"/", "/report"}:
                self._respond_html(200, report_html)
                return

            if parsed.path != "/fetch":
                self._respond_json(404, {"error": "Not found"})
                return

            params = parse_qs(parsed.query)
            symbol_list = params.get("symbol", [])
            if not symbol_list:
                self._respond_json(400, {"error": "Missing symbol parameter"})
                return

            symbol = symbol_list[0].upper()
            if not re.fullmatch(r"[A-Za-z]{1,10}", symbol):
                self._respond_json(400, {"error": "Invalid ETF symbol format"})
                return

            holdings = fetch_holdings(symbol, session=session)
            if not holdings:
                self._respond_json(
                    404, {"error": f"{symbol} not found or has no holdings data"}
                )
                return

            self._respond_json(200, {"symbol": symbol, "holdings": holdings})

        def _respond_json(self, code: int, body: dict) -> None:
            payload = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Access-Control-Allow-Origin", "null")
            self.end_headers()
            self.wfile.write(payload)

        def _respond_html(self, code: int, html: str) -> None:
            payload = html.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    server = HTTPServer(("127.0.0.1", API_SERVER_PORT), _Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    print(f"✓ Local API server started at http://127.0.0.1:{API_SERVER_PORT}")
