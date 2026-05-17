"""
10x Stock Screener — Quantitative Companion to 10x_stocks_2026_2028.md

What it does
------------
Fetches fundamentals + price data for a curated candidate list (US tickers),
scores each one against the framework defined in the research doc, and outputs
a ranked table + CSV snapshot.

Scoring is intentionally crude — this is a sanity-check tool, not an oracle.
A high score does NOT mean "buy". A low score does NOT mean "avoid".

Install
-------
    pip install -r research/requirements.txt

Run
---
    python3 research/screener_10x.py

Output
------
- Console: ranked table
- CSV: research/output_YYYY-MM-DD.csv
"""

from __future__ import annotations

import datetime as dt
import sys
from dataclasses import dataclass
from pathlib import Path

try:
    import pandas as pd
    import yfinance as yf
except ImportError:
    sys.stderr.write(
        "Missing dependencies. Run:\n"
        "    pip install -r research/requirements.txt\n"
    )
    sys.exit(1)


# --- Candidate universe -----------------------------------------------------
# Each entry: ticker -> (theme, notes)
# Edit freely; rerun the script after changes.
CANDIDATES: dict[str, tuple[str, str]] = {
    # AI Inference Infrastructure
    "CRDO": ("AI-Infra", "AEC cables, AI datacenter connectivity"),
    "ALAB": ("AI-Infra", "PCIe/CXL interconnect"),
    "VRT":  ("AI-Infra", "Liquid cooling, datacenter power"),
    "AEHR": ("AI-Infra", "SiC test systems"),
    "MRVL": ("AI-Infra", "Custom ASICs (Amazon Trainium)"),

    # Humanoid Robotics
    "SYM":  ("Robotics", "Warehouse robotics, Walmart anchor"),
    "TER":  ("Robotics", "Test + collaborative robots (UR/MiR)"),
    "KSCP": ("Robotics", "Security robots, micro-cap"),

    # Nuclear / SMR
    "OKLO": ("Nuclear",  "Microreactors, Sam Altman backed"),
    "SMR":  ("Nuclear",  "First NRC-certified SMR design"),
    "LEU":  ("Nuclear",  "Only US HALEU enrichment"),
    "BWXT": ("Nuclear",  "US Navy reactors, defensive"),
    "CCJ":  ("Nuclear",  "Largest uranium miner"),

    # Biotech (post-GLP-1)
    "VKTX": ("Biotech",  "Oral GLP-1, M&A candidate"),
    "ALNY": ("Biotech",  "RNAi platform"),
    "KROS": ("Biotech",  "Muscle preservation, GLP-1 combo"),
    "CRSP": ("Biotech",  "Gene editing, first commercial"),
    "RXRX": ("Biotech",  "AI drug discovery, NVDA stake"),

    # Defense / Space
    "RKLB": ("Defense",  "Rockets + satellites, Neutron 2026"),
    "ASTS": ("Defense",  "Direct-to-cell satellites"),
    "ACHR": ("Defense",  "eVTOL, DoD + commercial"),
    "KTOS": ("Defense",  "Unmanned combat aircraft"),
    "PL":   ("Defense",  "Satellite imagery + AI"),
}

# Benchmark for relative strength
BENCHMARK = "SPY"


# --- Scoring rules ----------------------------------------------------------
@dataclass
class Score:
    market_cap: float = 0
    revenue_growth: float = 0
    gross_margin: float = 0
    fcf: float = 0
    insider: float = 0
    rel_strength: float = 0

    @property
    def total(self) -> float:
        return (
            self.market_cap
            + self.revenue_growth
            + self.gross_margin
            + self.fcf
            + self.insider
            + self.rel_strength
        )


def score_market_cap(mcap_usd: float | None) -> float:
    """Small-cap bias: smaller = more 10x upside room."""
    if mcap_usd is None:
        return 0
    billions = mcap_usd / 1e9
    if billions < 5:
        return 1.0
    if billions < 20:
        return 0.5
    return 0.0


def score_revenue_growth(growth: float | None) -> float:
    """YoY revenue growth (decimal, e.g. 0.30 = 30%)."""
    if growth is None:
        return 0
    if growth > 0.30:
        return 2.0
    if growth > 0.20:
        return 1.0
    if growth > 0.10:
        return 0.5
    return 0.0


def score_gross_margin(gm: float | None) -> float:
    """Gross margin > 50% suggests pricing power / moat."""
    if gm is None:
        return 0
    if gm > 0.50:
        return 1.0
    if gm > 0.35:
        return 0.5
    return 0.0


def score_fcf(fcf_usd: float | None) -> float:
    """Positive FCF = path to self-sustainability."""
    if fcf_usd is None:
        return 0
    if fcf_usd > 0:
        return 1.0
    return 0.0


def score_insider(pct: float | None) -> float:
    """Insider ownership > 5% = founder skin in the game."""
    if pct is None:
        return 0
    if pct > 0.05:
        return 1.0
    if pct > 0.02:
        return 0.5
    return 0.0


def score_rel_strength(stock_ret: float | None, bench_ret: float | None) -> float:
    """52-week return vs benchmark."""
    if stock_ret is None or bench_ret is None:
        return 0
    if stock_ret > bench_ret:
        return 0.5
    return 0.0


# --- Data fetching ----------------------------------------------------------
def fetch_one(ticker: str) -> dict:
    """Pull fundamentals + 1y return for a single ticker."""
    try:
        t = yf.Ticker(ticker)
        info = t.info or {}
    except Exception as e:
        return {"ticker": ticker, "error": str(e)}

    # 1-year return
    try:
        hist = t.history(period="1y")
        if len(hist) >= 2:
            ret_1y = (hist["Close"].iloc[-1] / hist["Close"].iloc[0]) - 1
        else:
            ret_1y = None
    except Exception:
        ret_1y = None

    return {
        "ticker": ticker,
        "market_cap": info.get("marketCap"),
        "revenue_growth": info.get("revenueGrowth"),
        "gross_margin": info.get("grossMargins"),
        "fcf": info.get("freeCashflow"),
        "insider_pct": info.get("heldPercentInsiders"),
        "ret_1y": ret_1y,
    }


def fetch_benchmark_return() -> float | None:
    try:
        hist = yf.Ticker(BENCHMARK).history(period="1y")
        if len(hist) >= 2:
            return (hist["Close"].iloc[-1] / hist["Close"].iloc[0]) - 1
    except Exception:
        pass
    return None


# --- Pipeline ---------------------------------------------------------------
def fmt_mcap(v: float | None) -> str:
    if v is None:
        return "n/a"
    b = v / 1e9
    return f"{b:.1f}B" if b >= 1 else f"{v/1e6:.0f}M"


def fmt_pct(v: float | None) -> str:
    return f"{v*100:+.1f}%" if v is not None else "n/a"


def main() -> int:
    print(f"Fetching data for {len(CANDIDATES)} candidates...")
    bench_ret = fetch_benchmark_return()
    if bench_ret is not None:
        print(f"Benchmark ({BENCHMARK}) 1y return: {fmt_pct(bench_ret)}\n")

    rows = []
    for ticker, (theme, notes) in CANDIDATES.items():
        data = fetch_one(ticker)
        if "error" in data:
            print(f"  ! {ticker}: {data['error']}")
            continue

        s = Score(
            market_cap=score_market_cap(data["market_cap"]),
            revenue_growth=score_revenue_growth(data["revenue_growth"]),
            gross_margin=score_gross_margin(data["gross_margin"]),
            fcf=score_fcf(data["fcf"]),
            insider=score_insider(data["insider_pct"]),
            rel_strength=score_rel_strength(data["ret_1y"], bench_ret),
        )

        rows.append({
            "ticker": ticker,
            "theme": theme,
            "mcap": fmt_mcap(data["market_cap"]),
            "rev_growth": fmt_pct(data["revenue_growth"]),
            "gross_margin": fmt_pct(data["gross_margin"]),
            "fcf": fmt_mcap(data["fcf"]),
            "insider": fmt_pct(data["insider_pct"]),
            "ret_1y": fmt_pct(data["ret_1y"]),
            "score": round(s.total, 2),
            "notes": notes,
        })

    if not rows:
        print("No data fetched. Check network / yfinance availability.")
        return 1

    df = pd.DataFrame(rows).sort_values("score", ascending=False).reset_index(drop=True)

    print("\n=== Ranked candidates (high score = more 10x-like profile) ===\n")
    display_cols = ["ticker", "theme", "mcap", "rev_growth", "gross_margin",
                    "fcf", "insider", "ret_1y", "score"]
    print(df[display_cols].to_string(index=False))

    today = dt.date.today().isoformat()
    out_path = Path(__file__).parent / f"output_{today}.csv"
    df.to_csv(out_path, index=False)
    print(f"\nSaved snapshot to: {out_path}")

    print("\nReminder: high score != buy signal. Read 10x_stocks_2026_2028.md")
    print("for the qualitative thesis and risks before acting on any of this.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
