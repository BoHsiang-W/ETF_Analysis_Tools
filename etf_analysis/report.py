"""HTML report generation using template-based placeholder substitution."""

import json
from pathlib import Path

from etf_analysis.config import API_SERVER_PORT, COLOR_POOL, ETF_COLORS, TOP_N

_TEMPLATE_PATH = Path(__file__).resolve().parent.parent / "templates" / "etf_report.html"


def render_html_report(
    all_holdings: dict[str, list[dict]],
    etfs: list[str],
) -> str:
    """Render the standalone HTML report as an in-memory string."""
    template = _TEMPLATE_PATH.read_text(encoding="utf-8")

    return (
        template
        .replace("__TOP_N__", str(TOP_N))
        .replace("__RAW_HOLDINGS_JSON__", json.dumps(all_holdings, ensure_ascii=False))
        .replace("__ETFS_JSON__", json.dumps(etfs))
        .replace("__ETF_COLORS_JSON__", json.dumps(ETF_COLORS))
        .replace("__COLOR_POOL_JSON__", json.dumps(COLOR_POOL))
        .replace("__API_PORT__", str(API_SERVER_PORT))
    )


def save_html_report(
    all_holdings: dict[str, list[dict]],
    etfs: list[str],
    output_path: Path,
) -> None:
    """Write a standalone HTML report with embedded holdings JSON for JS-driven ETF management."""
    html = render_html_report(all_holdings, etfs)

    output_path.write_text(html, encoding="utf-8")
