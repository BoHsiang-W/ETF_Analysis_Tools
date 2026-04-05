# ETF Analysis Tools

A lightweight toolkit for ETF comparison workflows, including:

- A modular Python app for ETF holdings scraping and interactive comparison
- A Google Apps Script for Google Sheets-based comparison tables
- Data sourced from stockanalysis.com (parsers may need updates if page structure changes)

## Project Structure

- `etf_holdings_comparison.py`
  - Python entry point
  - Fetches holdings, builds cross-ETF comparison, starts local server
  - Opens report in browser at `http://127.0.0.1:18432/`

- `etf_analysis/`
  - `config.py`: ETF list, constants, color config, request headers
  - `scraper.py`: HTTP session + multi-strategy holdings parser
  - `comparison.py`: cross-ETF comparison table builder
  - `report.py`: HTML template rendering (in-memory)
  - `server.py`: local API server (`/` report page, `/fetch` for dynamic ETF add)
  - `__init__.py`: package exports

- `templates/etf_report.html`
  - HTML/CSS/JS template used by the Python app

- `etf_holdings_comparison.gs`
  - Google Apps Script alternative for Sheet-based visualization

## Python Environment

`uv` is recommended for environment and dependency management.

1. Create a virtual environment and install dependencies:

```bash
uv venv
uv pip install -r requirements.txt
```

## Usage

Run commands from the project root.

### 1) Python app (interactive browser report)

```bash
uv run python .\etf_holdings_comparison.py
```

Expected behavior:

- Console shows fetch progress and comparison table
- Browser opens `http://127.0.0.1:18432/`
- Report is served from memory (no CSV/HTML output files required)
- Keep the Python process running to support "Add ETF" in the browser

Stop with `Ctrl + C`.

### 2) Google Sheets comparison (Apps Script)

1. Open Google Sheets
2. Go to Extensions > Apps Script
3. Paste the contents of `etf_holdings_comparison.gs`
4. Run `main()`

Expected result:

- A sheet named `ETF Compare` with styled comparison table and heatmap-like formatting

## Configuration

Primary runtime settings are in `etf_analysis/config.py`:

- `ETFS`: default ETF list (for initial load)
- `API_SERVER_PORT`: local web server port

## HTML Result Snapshot

![ETF HTML report snapshot](docs/images/html-result-snapshot.png)

## Google Sheets Result Snapshot

![Google Sheets ETF comparison snapshot](docs/images/google-sheets-snapshot.png)

## Notes

- Source data depends on stockanalysis.com structure and availability.
- If stockanalysis.com HTML/JSON changes, parsing in `etf_analysis/scraper.py` may require updates.
- On Windows, folder rename/move may be blocked while terminal/editor processes are holding file handles.
- The Google Apps Script is a no-install alternative for quick comparisons, but does not support dynamic features such as "Add ETF" or live report updates — re-running the script is required for any changes.
