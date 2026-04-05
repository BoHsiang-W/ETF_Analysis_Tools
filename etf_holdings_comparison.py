"""
ETF Top 25 Holdings Comparison
Fetches the top 25 holdings for each ETF from stockanalysis.com and builds a comparison table.
Reference: https://stockanalysis.com/etf/compare/qqq-vs-voo-vs-vgt-vs-smh/
"""

import time
import webbrowser

from etf_analysis import (
    ETFS,
    build_comparison_table,
    build_http_session,
    fetch_holdings,
    render_html_report,
    start_api_server,
)


def main() -> None:
    """Fetch ETF holdings, build comparison, generate report, and serve API."""
    print("=" * 60)
    print("ETF Top 25 Holdings Comparison Tool")
    print(f"ETFs: {', '.join(ETFS)}")
    print(f"Source: https://stockanalysis.com/etf/compare/{'-vs-'.join(e.lower() for e in ETFS)}/")
    print("=" * 60)

    session = build_http_session()

    all_holdings: dict[str, list[dict]] = {}
    active_etfs: list[str] = []

    for etf in ETFS:
        holdings = fetch_holdings(etf, session=session)
        all_holdings[etf] = holdings
        active_etfs.append(etf)
        print(f"  ✓ {etf}: fetched {len(holdings)} holdings")
        time.sleep(1)

    if all(len(h) == 0 for h in all_holdings.values()):
        print("✗ All ETF fetches failed — aborting")
        return

    comparison = build_comparison_table(all_holdings, active_etfs)

    print("\n" + "=" * 60)
    print("ETF Holdings Cross-Comparison")
    print("=" * 60)
    print(comparison.to_string(index=False))

    report_html = render_html_report(all_holdings, active_etfs)
    start_api_server(session, report_html)
    report_url = "http://127.0.0.1:18432/"
    webbrowser.open(report_url)
    print("✓ Opening report in default browser (served from memory)")
    print("  (Keep this window open to support adding ETFs from the browser)")

    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        print("\n✓ Exiting")


if __name__ == "__main__":
    main()
