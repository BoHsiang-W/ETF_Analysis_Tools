"""ETF Analysis Tools — public API."""

from etf_analysis.comparison import build_comparison_table
from etf_analysis.config import (
    API_SERVER_PORT,
    COLOR_POOL,
    ETFS,
    ETF_COLORS,
    TOP_N,
)
from etf_analysis.report import render_html_report, save_html_report
from etf_analysis.scraper import build_http_session, fetch_holdings
from etf_analysis.server import start_api_server

__all__ = [
    "build_comparison_table",
    "build_http_session",
    "fetch_holdings",
    "render_html_report",
    "save_html_report",
    "start_api_server",
    "API_SERVER_PORT",
    "COLOR_POOL",
    "ETFS",
    "ETF_COLORS",
    "TOP_N",
]
