"""Build cross-comparison DataFrame from ETF holdings data."""

import pandas as pd

from etf_analysis.config import TOP_N


def build_comparison_table(
    all_holdings: dict[str, list[dict]], etfs: list[str]
) -> pd.DataFrame:
    """Merge all ETF holdings into a single cross-comparison DataFrame."""
    all_symbols: dict[str, dict] = {}
    for etf, holdings in all_holdings.items():
        for h in holdings:
            sym = h["symbol"]
            if sym not in all_symbols:
                all_symbols[sym] = {"Symbol": sym, "Name": h["name"]}
            all_symbols[sym][f"{etf}_Weight%"] = h["weight"]
            all_symbols[sym][f"{etf}_Rank"] = h["rank"]

    df = pd.DataFrame(all_symbols.values())

    for etf in etfs:
        if f"{etf}_Weight%" not in df.columns:
            df[f"{etf}_Weight%"] = None
        if f"{etf}_Rank" not in df.columns:
            df[f"{etf}_Rank"] = None

    weight_cols = [f"{etf}_Weight%" for etf in etfs]
    rank_cols = [f"{etf}_Rank" for etf in etfs]

    df["Count"] = df[weight_cols].notna().sum(axis=1)
    df["Avg_Weight%"] = df[weight_cols].mean(axis=1).round(2)
    df["Avg_Rank"] = df[rank_cols].fillna(TOP_N + 1).mean(axis=1).round(1)

    df = df.sort_values(
        ["Avg_Rank", "Avg_Weight%"], ascending=[True, False]
    ).reset_index(drop=True)

    col_order = ["Symbol", "Name"]
    for etf in etfs:
        col_order += [f"{etf}_Rank", f"{etf}_Weight%"]
    col_order += ["Count", "Avg_Weight%", "Avg_Rank"]

    return df[[c for c in col_order if c in df.columns]]
