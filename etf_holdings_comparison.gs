/**
 * ETF Top 25 Holdings Comparison Tool — Google Apps Script
 *
 * Features:
 *   1. Fetch top 25 holdings for ETFs from stockanalysis.com
 *   2. Create cross-comparison sheet with heatmap conditional formatting and white theme
 *
 * Usage:
 *   1. Open Google Sheet → Extensions → Apps Script
 *   2. Paste this code → Save
 *   3. Execute main() function (authorization required on first run)
 *   4. Or use custom menu "ETF Tools → Update ETF Holdings Comparison"
 *
 * Source: https://stockanalysis.com/etf/compare/qqq-vs-voo-vs-vgt-vs-smh/
 */

// ── Configuration ──
const ETFS = ["QQQ", "VOO", "VGT", "SMH"];
const TOP_N = 25;
const BASE_URL = "https://stockanalysis.com/etf/{symbol}/holdings/";

const ETF_COLORS = {
  QQQ: { hex: "#4f46e5", light: "#eef2ff" },  // Indigo
  VOO: { hex: "#059669", light: "#ecfdf5" },  // Green
  VGT: { hex: "#d97706", light: "#fffbeb" },  // Amber
  SMH: { hex: "#dc2626", light: "#fef2f2" },  // Red
};

// ── Menu ──
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("ETF Tools")
    .addItem("Update ETF Holdings Comparison", "main")
    .addToUi();
}

// ── Main Program ──
function main() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();

  // Fetch all ETF holdings
  const allHoldings = {};
  for (const etf of ETFS) {
    const holdings = fetchHoldings_(etf);
    if (holdings.length === 0) {
      ui.alert(`⚠ Unable to fetch holdings data for ${etf}, please try again later`);
      return;
    }
    allHoldings[etf] = holdings;
    Utilities.sleep(1000); // Polite delay
  }

  // Write to comparison sheet
  writeCompareSheet_(ss, allHoldings);

  // Switch to comparison sheet
  const compareSheet = ss.getSheetByName("ETF Compare");
  if (compareSheet) ss.setActiveSheet(compareSheet);

  ui.alert(
    "✅ Complete",
    `Updated top ${TOP_N} holdings comparison for ${ETFS.join(", ")}\n` +
    `Updated: ${Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd HH:mm")}`,
    ui.ButtonSet.OK
  );
}

// ══════════════════════════════════════════════════════════
// Fetch Holdings
// ══════════════════════════════════════════════════════════

function fetchHoldings_(etfSymbol) {
  const url = BASE_URL.replace("{symbol}", etfSymbol.toLowerCase());
  Logger.log("Fetching " + etfSymbol + " -> " + url);

  const options = {
    muteHttpExceptions: true,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  };

  const resp = UrlFetchApp.fetch(url, options);
  if (resp.getResponseCode() !== 200) {
    Logger.log("HTTP " + resp.getResponseCode() + " for " + etfSymbol);
    return [];
  }
  const html = resp.getContentText();

  // Strategy 1: Try parsing from <table>
  const holdings = parseHtmlTable_(html);
  if (holdings.length > 0) return holdings.slice(0, TOP_N);

  // Strategy 2: Try parsing from __NEXT_DATA__ JSON
  const jsonHoldings = parseNextData_(html);
  if (jsonHoldings.length > 0) return jsonHoldings.slice(0, TOP_N);

  Logger.log("⚠ Unable to parse " + etfSymbol);
  return [];
}

/**
 * Parse holdings data from HTML table
 */
function parseHtmlTable_(html) {
  const holdings = [];

  // Find table block — conservative regex, parse <tr> line by line
  const tableMatch = html.match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) return holdings;

  const tableHtml = tableMatch[0];
  const trRegex = /<tr[\s>][\s\S]*?<\/tr>/gi;
  let trMatch;
  let rank = 0;

  while ((trMatch = trRegex.exec(tableHtml)) !== null) {
    const tr = trMatch[0];
    // Skip header rows
    if (tr.includes("<th")) continue;

    // Extract text content from all <td> elements
    const tdTexts = [];
    const tdRegex = /<td[\s\S]*?>([\s\S]*?)<\/td>/gi;
    let tdMatch;
    while ((tdMatch = tdRegex.exec(tr)) !== null) {
      // Remove HTML tags to get plain text
      const text = tdMatch[1].replace(/<[^>]*>/g, "").trim();
      tdTexts.push(text);
    }

    if (tdTexts.length < 4) continue;

    // Fields: [rank, symbol, name, weight%, shares]
    const symbol = tdTexts[1];
    const name = tdTexts[2];
    const weightStr = tdTexts[3].replace("%", "").replace(",", "");
    const weight = parseFloat(weightStr);

    if (!symbol || isNaN(weight)) continue;

    rank++;
    holdings.push({
      rank: rank,
      symbol: symbol,
      name: name,
      weight: weight,
    });

    if (rank >= TOP_N) break;
  }

  return holdings;
}

/**
 * Parse holdings JSON from __NEXT_DATA__ script tag
 */
function parseNextData_(html) {
  const holdings = [];
  const match = html.match(
    /<script\s+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i
  );
  if (!match) return holdings;

  try {
    const data = JSON.parse(match[1]);
    const props = (data.props || {}).pageProps || {};
    const list =
      props.holdings ||
      ((props.data || {}).holdings) ||
      [];
    for (let i = 0; i < Math.min(list.length, TOP_N); i++) {
      const h = list[i];
      holdings.push({
        rank: i + 1,
        symbol: h.symbol || h.s || "",
        name: h.name || h.n || "",
        weight: h.weight || h.w || 0,
      });
    }
  } catch (e) {
    Logger.log("JSON parse error: " + e.message);
  }
  return holdings;
}

// ══════════════════════════════════════════════════════════
// Write Cross-Comparison Sheet
// ══════════════════════════════════════════════════════════

function writeCompareSheet_(ss, allHoldings) {
  const sheetName = "ETF Compare";
  let sheet = ss.getSheetByName(sheetName);
  if (sheet) {
    sheet.clear();
    sheet.clearConditionalFormatRules();
  } else {
    sheet = ss.insertSheet(sheetName, 0); // Place at front
  }

  const now = Utilities.formatDate(new Date(), "America/New_York", "yyyy-MM-dd HH:mm");

  // Build comparison data
  const symbolMap = {}; // symbol -> { name, etf_weight, etf_rank }
  for (const etf of ETFS) {
    for (const h of allHoldings[etf]) {
      if (!symbolMap[h.symbol]) {
        symbolMap[h.symbol] = { symbol: h.symbol, name: h.name };
      }
      symbolMap[h.symbol][etf + "_w"] = h.weight;
      symbolMap[h.symbol][etf + "_r"] = h.rank;
    }
  }

  // Calculate count, avg weight, avg rank
  const rows = Object.values(symbolMap);
  for (const row of rows) {
    let count = 0;
    let sumW = 0;
    let sumR = 0;
    for (const etf of ETFS) {
      if (row[etf + "_w"] != null) {
        count++;
        sumW += row[etf + "_w"];
      }
      sumR += row[etf + "_r"] != null ? row[etf + "_r"] : TOP_N + 1;
    }
    row._count = count;
    row._avgW = count > 0 ? Math.round((sumW / count) * 100) / 100 : 0;
    row._avgR = Math.round((sumR / ETFS.length) * 10) / 10;
  }

  // Sort: lower average rank first
  rows.sort((a, b) => a._avgR - b._avgR || b._avgW - a._avgW);

  // ── Title ──
  sheet.getRange("A1").setValue("ETF Top " + TOP_N + " Holdings Cross-Comparison");
  sheet
    .getRange("A1")
    .setFontSize(14)
    .setFontWeight("bold")
    .setFontColor("#1e293b")
    .setFontFamily("Google Sans");
  sheet.getRange("A2").setValue(
    ETFS.join(" vs ") + " · stockanalysis.com · " + now
  );
  sheet.getRange("A2").setFontColor("#64748b").setFontSize(9).setFontFamily("Google Sans");

  // ── Header Row 1: ETF Names (merged) ──
  const hRow1 = 4;
  const hRow2 = 5;
  const dataStartRow = 6;

  // Fixed columns: #, Symbol, Name
  sheet.getRange(hRow1, 1).setValue("#");
  sheet.getRange(hRow1, 2).setValue("Symbol");
  sheet.getRange(hRow1, 3).setValue("Name");
  sheet.getRange(hRow1, 1, 1, 3).setFontWeight("bold").setBackground("#f1f5f9").setFontColor("#334155").setFontFamily("Google Sans");
  // Second header row empty for fixed columns
  sheet.getRange(hRow2, 1, 1, 3).setBackground("#f1f5f9");

  // Merge header rows for fixed columns
  for (let c = 1; c <= 3; c++) {
    sheet.getRange(hRow1, c, 2, 1).merge().setVerticalAlignment("middle");
  }

  // ETF columns (2 columns per ETF: Rank, Weight%)
  let col = 4;
  const etfColStart = {}; // etf -> start column (of weight col)
  for (const etf of ETFS) {
    const color = ETF_COLORS[etf] || ETF_COLORS.QQQ;

    // Row 1: ETF Name (merge 2 cols)
    sheet.getRange(hRow1, col, 1, 2).merge();
    sheet.getRange(hRow1, col).setValue(etf);
    sheet
      .getRange(hRow1, col, 1, 2)
      .setFontWeight("bold")
      .setBackground(color.hex)
      .setFontColor("#ffffff")
      .setHorizontalAlignment("center");

    // Row 2: Sub-headers
    sheet.getRange(hRow2, col).setValue("Rank");
    sheet.getRange(hRow2, col + 1).setValue("Weight%");
    sheet
      .getRange(hRow2, col, 1, 2)
      .setBackground(color.light)
      .setFontColor(color.hex)
      .setFontWeight("bold")
      .setFontFamily("Google Sans")
      .setHorizontalAlignment("center");

    etfColStart[etf] = col + 1; // weight column
    col += 2;
  }

  // Summary columns: Count, Avg Weight%, Avg Rank
  const countCol = col;
  const avgWCol = col + 1;
  const avgRCol = col + 2;
  sheet.getRange(hRow1, countCol).setValue("Count");
  sheet.getRange(hRow1, avgWCol).setValue("Avg%");
  sheet.getRange(hRow1, avgRCol).setValue("Avg Rank");
  sheet
    .getRange(hRow1, countCol, 1, 3)
    .setFontWeight("bold")
    .setBackground("#f1f5f9")
    .setFontColor("#334155")
    .setFontFamily("Google Sans")
    .setHorizontalAlignment("center");
  // Merge row1+row2 for summary columns
  for (let c = countCol; c <= avgRCol; c++) {
    sheet.getRange(hRow1, c, 2, 1).merge().setVerticalAlignment("middle");
  }
  sheet.getRange(hRow2, countCol, 1, 3).setBackground("#f1f5f9");

  // ── Data Rows ──
  const allDataRows = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowData = [i + 1, r.symbol, r.name];

    for (const etf of ETFS) {
      const rank = r[etf + "_r"];
      const weight = r[etf + "_w"];
      rowData.push(rank != null ? rank : "");
      rowData.push(weight != null ? weight : "");
    }

    rowData.push(r._count);
    rowData.push(r._avgW);
    rowData.push(r._avgR);

    allDataRows.push(rowData);
  }

  if (allDataRows.length > 0) {
    const totalCols = 3 + ETFS.length * 2 + 3;
    sheet
      .getRange(dataStartRow, 1, allDataRows.length, totalCols)
      .setValues(allDataRows);

    // Symbol column — Hyperlinks
    for (let i = 0; i < rows.length; i++) {
      const cell = sheet.getRange(dataStartRow + i, 2);
      const sym = rows[i].symbol;
      cell.setFormula(
        '=HYPERLINK("https://stockanalysis.com/stocks/' +
          sym.toLowerCase() +
          '/","' +
          sym +
          '")'
      );
      cell.setFontColor("#1155cc").setFontWeight("bold");
    }

    // Data area font
    sheet
      .getRange(dataStartRow, 1, allDataRows.length, totalCols)
      .setFontFamily("Google Sans");

    // Name column
    sheet
      .getRange(dataStartRow, 3, allDataRows.length, 1)
      .setFontColor("#64748b");

    // Weight% column — Number format + Heatmap
    const rules = [];
    for (const etf of ETFS) {
      const wCol = etfColStart[etf];
      const rCol = wCol - 1; // rank column

      // Weight format
      const wRange = sheet.getRange(dataStartRow, wCol, allDataRows.length, 1);
      wRange.setNumberFormat("0.00\"%\"").setHorizontalAlignment("center");

      // Rank format
      const rRange = sheet.getRange(dataStartRow, rCol, allDataRows.length, 1);
      rRange.setHorizontalAlignment("center").setFontColor("#94a3b8").setFontSize(9);

      // Mark empty cells
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][etf + "_w"] == null) {
          sheet
            .getRange(dataStartRow + i, rCol, 1, 2)
            .setBackground("#f8fafc")
            .setFontColor("#cbd5e1");
        }
      }

      // Heatmap conditional format (light background → ETF color)
      const color = ETF_COLORS[etf];
      const rule = SpreadsheetApp.newConditionalFormatRule()
        .setGradientMinpointWithValue(
          "#ffffff",
          SpreadsheetApp.InterpolationType.NUMBER,
          "0"
        )
        .setGradientMidpointWithValue(
          color.light,
          SpreadsheetApp.InterpolationType.PERCENTILE,
          "50"
        )
        .setGradientMaxpointWithValue(
          color.hex,
          SpreadsheetApp.InterpolationType.MAX,
          "0"
        )
        .setRanges([wRange])
        .build();
      rules.push(rule);
    }

    // Count column — Conditional format (1=Red, 4=Green)
    const countRange = sheet.getRange(
      dataStartRow,
      countCol,
      allDataRows.length,
      1
    );
    countRange.setHorizontalAlignment("center").setFontWeight("bold");
    const countRule = SpreadsheetApp.newConditionalFormatRule()
      .setGradientMinpointWithValue(
        "#fecaca",
        SpreadsheetApp.InterpolationType.NUMBER,
        "1"
      )
      .setGradientMaxpointWithValue(
        "#86efac",
        SpreadsheetApp.InterpolationType.NUMBER,
        "4"
      )
      .setRanges([countRange])
      .build();
    rules.push(countRule);

    // Avg columns
    sheet
      .getRange(dataStartRow, avgWCol, allDataRows.length, 1)
      .setNumberFormat("0.00\"%\"")
      .setHorizontalAlignment("center");
    sheet
      .getRange(dataStartRow, avgRCol, allDataRows.length, 1)
      .setNumberFormat("0.0")
      .setHorizontalAlignment("center");

    sheet.setConditionalFormatRules(rules);
  }

  // ── Styling ──
  const lastRow = dataStartRow + rows.length;
  const lastCol = 3 + ETFS.length * 2 + 3;

  // Global white background + dark text
  sheet.getRange(1, 1, lastRow, lastCol).setBackground("#ffffff").setFontColor("#1e293b");

  // # column light gray
  sheet.getRange(dataStartRow, 1, rows.length, 1).setFontColor("#94a3b8");

  // Reapply header colors
  sheet.getRange(hRow1, 1, 1, 3).setBackground("#f1f5f9").setFontColor("#334155");
  sheet.getRange(hRow2, 1, 1, 3).setBackground("#f1f5f9").setFontColor("#334155");
  col = 4;
  for (const etf of ETFS) {
    const color = ETF_COLORS[etf];
    sheet.getRange(hRow1, col, 1, 2).setBackground(color.hex).setFontColor("#ffffff");
    sheet.getRange(hRow2, col, 1, 2).setBackground(color.light).setFontColor(color.hex);
    col += 2;
  }
  sheet.getRange(hRow1, countCol, 2, 3).setBackground("#f1f5f9").setFontColor("#334155");

  // Symbol column link color + Name column gray
  for (let i = 0; i < rows.length; i++) {
    sheet.getRange(dataStartRow + i, 2).setFontColor("#1d4ed8");
    sheet.getRange(dataStartRow + i, 3).setFontColor("#64748b");
  }

  // Title colors
  sheet.getRange("A1").setFontColor("#1e293b");
  sheet.getRange("A2").setFontColor("#64748b");

  // Column widths
  sheet.setColumnWidth(1, 35);
  sheet.setColumnWidth(2, 80);
  sheet.setColumnWidth(3, 280);
  for (let c = 4; c <= lastCol; c++) {
    sheet.setColumnWidth(c, 75);
  }

  // Freeze rows
  sheet.setFrozenRows(hRow2);
  sheet.setFrozenColumns(3);

  // Alternating row colors (light gray)
  for (let i = 0; i < rows.length; i++) {
    if (i % 2 === 1) {
      sheet
        .getRange(dataStartRow + i, 1, 1, lastCol)
        .setBackground("#f8fafc");
    }
  }

  // Data area borders
  sheet
    .getRange(hRow1, 1, lastRow - hRow1 + 1, lastCol)
    .setBorder(true, true, true, true, true, true, "#e2e8f0", SpreadsheetApp.BorderStyle.SOLID);
}
