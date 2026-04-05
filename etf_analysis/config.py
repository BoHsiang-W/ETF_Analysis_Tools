"""Shared constants and configuration for the ETF analysis package."""

ETFS: list[str] = ["QQQ", "VOO"]
BASE_URL: str = "https://stockanalysis.com/etf/{}/holdings/"
TOP_N: int = 25
API_SERVER_PORT: int = 18432

ETF_COLORS: dict[str, dict[str, str]] = {
    "QQQ": {"hex": "#4f46e5", "light": "#eef2ff"},
    "VOO": {"hex": "#059669", "light": "#ecfdf5"},
    "VGT": {"hex": "#d97706", "light": "#fffbeb"},
    "SMH": {"hex": "#dc2626", "light": "#fef2f2"},
}

# Fallback color pool — assigned in order to ETFs not in ETF_COLORS
COLOR_POOL: list[dict[str, str]] = [
    {"hex": "#7c3aed", "light": "#f5f3ff"},
    {"hex": "#db2777", "light": "#fdf2f8"},
    {"hex": "#0891b2", "light": "#ecfeff"},
    {"hex": "#65a30d", "light": "#f7fee7"},
    {"hex": "#ea580c", "light": "#fff7ed"},
    {"hex": "#0284c7", "light": "#f0f9ff"},
]

REQUEST_HEADERS: dict[str, str] = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}
