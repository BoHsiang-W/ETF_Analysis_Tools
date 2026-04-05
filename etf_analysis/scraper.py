"""ETF holdings scraper with Chain of Responsibility parsing strategy."""

import json
import re
from collections.abc import Callable

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from etf_analysis.config import BASE_URL, REQUEST_HEADERS, TOP_N


def build_http_session() -> requests.Session:
    """Create an HTTP session with automatic retry logic."""
    session = requests.Session()
    retry = Retry(
        total=3,
        backoff_factor=1,
        status_forcelist=[429, 500, 502, 503, 504],
    )
    session.mount("https://", HTTPAdapter(max_retries=retry))
    session.headers.update(REQUEST_HEADERS)
    return session


def _normalize_holding(index: int, raw: dict) -> dict:
    """Normalize a single holding dict from varying JSON key formats."""
    return {
        "rank": index + 1,
        "symbol": raw.get("symbol", raw.get("s", "")),
        "name": raw.get("name", raw.get("n", "")),
        "weight": raw.get("weight", raw.get("w", 0)),
    }


def _parse_next_data(soup: BeautifulSoup) -> list[dict]:
    """Extract holdings from Next.js __NEXT_DATA__ JSON."""
    script_tag = soup.find("script", id="__NEXT_DATA__")
    if not script_tag:
        return []
    try:
        data = json.loads(script_tag.string)
        props = data.get("props", {}).get("pageProps", {})
        holding_data = props.get(
            "holdings", props.get("data", {}).get("holdings", [])
        )
        if not holding_data:
            return []
        return [_normalize_holding(i, h) for i, h in enumerate(holding_data[:TOP_N])]
    except (json.JSONDecodeError, KeyError):
        return []


def _parse_embedded_json(soup: BeautifulSoup) -> list[dict]:
    """Extract holdings from embedded JSON in script tags via bracket counting."""
    for script in soup.find_all("script"):
        if not script.string or "holdings" not in script.string:
            continue
        idx = script.string.find('"holdings"')
        if idx == -1:
            continue
        arr_start = script.string.find("[", idx)
        if arr_start == -1:
            continue
        depth = 0
        end_pos = arr_start
        for end_pos in range(arr_start, len(script.string)):
            if script.string[end_pos] == "[":
                depth += 1
            elif script.string[end_pos] == "]":
                depth -= 1
                if depth == 0:
                    break
        if depth != 0:
            continue
        try:
            holding_data = json.loads(script.string[arr_start : end_pos + 1])
            holdings = [
                _normalize_holding(i, h)
                for i, h in enumerate(holding_data[:TOP_N])
            ]
            if holdings:
                return holdings
        except json.JSONDecodeError:
            continue
    return []


def _parse_html_table(soup: BeautifulSoup) -> list[dict]:
    """Fallback: parse holdings from an HTML table."""
    table = soup.find("table")
    if not table:
        return []
    holdings: list[dict] = []
    rows = table.find_all("tr")
    for row in rows[1 : TOP_N + 1]:
        cells = row.find_all("td")
        if len(cells) < 4:
            continue
        rank_text = cells[0].get_text(strip=True)
        symbol = cells[1].get_text(strip=True)
        name = cells[2].get_text(strip=True)
        weight_text = cells[3].get_text(strip=True).replace("%", "")
        try:
            weight = float(weight_text)
        except ValueError:
            weight = 0.0
        holdings.append({
            "rank": int(rank_text) if rank_text.isdigit() else len(holdings) + 1,
            "symbol": symbol,
            "name": name,
            "weight": weight,
        })
    return holdings


# Chain of Responsibility: parsers tried in order until one succeeds
_PARSERS: list[Callable[[BeautifulSoup], list[dict]]] = [
    _parse_next_data,
    _parse_embedded_json,
    _parse_html_table,
]


def fetch_holdings(
    etf_symbol: str, session: requests.Session | None = None
) -> list[dict]:
    """Fetch the top N holdings for a single ETF from stockanalysis.com."""
    if not re.fullmatch(r"[A-Za-z]{1,10}", etf_symbol):
        raise ValueError(f"Invalid ETF symbol: {etf_symbol}")

    url = BASE_URL.format(etf_symbol.lower())
    print(f"  Fetching {etf_symbol} -> {url}")

    http = session or build_http_session()
    try:
        resp = http.get(url, timeout=30)
        resp.raise_for_status()
    except requests.RequestException as exc:
        print(f"  ✗ Failed to fetch {etf_symbol}: {exc}")
        return []

    soup = BeautifulSoup(resp.text, "lxml")

    for parser in _PARSERS:
        holdings = parser(soup)
        if holdings:
            return holdings

    print(f"  ⚠ Could not parse holdings for {etf_symbol}, printing page structure...")
    tables = soup.find_all("table")
    print(f"    Found {len(tables)} table(s)")
    scripts_with_data = [
        s for s in soup.find_all("script") if s.string and len(s.string) > 500
    ]
    print(f"    Found {len(scripts_with_data)} script tag(s) with data")
    return []
