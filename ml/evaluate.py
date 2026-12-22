"""Compare an XGBoost prototype with simple baselines on stored daily bars.

Target: each stock's adjusted return over its next five trading sessions, using
only information available after the current session closes. Reads the private
local API; nothing is published and no forecast is produced for the dashboard.

Run: python ml/evaluate.py                   # walk-forward validation
     python ml/evaluate.py --final-holdout   # once, after all choices are fixed
"""
from __future__ import annotations

import argparse
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
import random
from statistics import fmean, stdev
import sys
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
WIB = timezone(timedelta(hours=7))
INDEX = "^JKSE"
HORIZON = 5
LOOKBACK = 20
FOLDS = 4
HOLDOUT = 0.2
MIN_DATES = 500
# Fixed before seeing any result. Changing them after --final-holdout spends the holdout.
PARAMS = {"objective": "reg:squarederror", "max_depth": 3, "eta": 0.05, "subsample": 0.8,
          "colsample_bytree": 0.8, "min_child_weight": 20, "seed": 7}
ROUNDS = 200
FEATURES = ("return_1", "return_5", "return_20", "volatility_20", "volume_ratio_20", "price_to_mean_20",
            "index_return_1", "index_return_5", "index_return_20", "relative_return_5", "peer_return_5")
NAN = float("nan")


class EvaluationError(ValueError):
    pass


def clean_bars(rows):
    """Return sorted (date, adjusted close, volume) tuples, one per trading date."""
    result = {}
    for row in rows:
        price, volume = row.get("adj_close"), row.get("volume")
        if not isinstance(price, (int, float)) or not math.isfinite(price) or price <= 0:
            continue
        day = datetime.fromisoformat(row["bar_time"].replace("Z", "+00:00")).astimezone(WIB).date().isoformat()
        if day in result:
            raise EvaluationError("Duplicate daily bar for " + str(row.get("ticker")) + " on " + day)
        result[day] = (day, float(price), volume if isinstance(volume, (int, float)) else NAN)
    return [result[day] for day in sorted(result)]


def past_returns(bars):
    """Per date: returns over the previous 1, 5 and 20 sessions."""
    return {bars[i][0]: tuple(bars[i][1] / bars[i - n][1] - 1 if i >= n else NAN for n in (1, 5, 20))
            for i in range(len(bars))}


def build_rows(history, index_bars):
    returns = {ticker: past_returns(bars) for ticker, bars in history.items()}
    index = past_returns(index_bars)
    rows = []
    for ticker, bars in history.items():
        for i in range(LOOKBACK, len(bars) - HORIZON):
            day, price, volume = bars[i]
            window = bars[i - LOOKBACK:i + 1]
            daily = [b[1] / a[1] - 1 for a, b in zip(window, window[1:])]
            mean_volume = fmean(bar[2] for bar in window[1:])
            own, market = returns[ticker][day], index.get(day, (NAN, NAN, NAN))
            peers = [r[day][1] for name, r in returns.items()
                     if name != ticker and day in r and not math.isnan(r[day][1])]
            rows.append({
                "ticker": ticker, "date": day, "target_date": bars[i + HORIZON][0],
                "target": bars[i + HORIZON][1] / price - 1,
                "features": [*own, stdev(daily), volume / mean_volume if mean_volume > 0 else NAN,
                             price / fmean(bar[1] for bar in window[1:]) - 1, *market,
                             own[1] - market[1], fmean(peers) if peers else NAN],
            })
    return sorted(rows, key=lambda row: (row["date"], row["ticker"]))


def split(rows, first, last):
    """Test rows in [first, last]; train rows whose target was known before first."""
    return ([row for row in rows if row["target_date"] < first],
            [row for row in rows if first <= row["date"] <= last])


def windows(dates):
    """Expanding walk-forward test windows, then the untouched holdout."""
    cut = int(len(dates) * (1 - HOLDOUT))
    size = cut // (FOLDS + 1)
    starts = [size * (i + 1) for i in range(FOLDS)] + [cut]
    folds = [(dates[a], dates[b - 1]) for a, b in zip(starts, starts[1:])]
    return folds, (dates[cut], dates[-1])


def xgboost_fit_predict(train, test):
    import numpy as np
    import xgboost as xgb

    def matrix(rows):
        return np.array([row["features"] for row in rows], dtype=float)

    model = xgb.train(PARAMS, xgb.DMatrix(matrix(train), label=[row["target"] for row in train],
                                          feature_names=list(FEATURES)), num_boost_round=ROUNDS)
    return [float(v) for v in model.predict(xgb.DMatrix(matrix(test), feature_names=list(FEATURES)))]


def predict(train, test, fit_predict):
    mean = fmean(row["target"] for row in train)
    return {"zero_return": [0.0] * len(test), "training_mean": [mean] * len(test),
            "xgboost": fit_predict(train, test)}


def error_interval(test, predictions, draws=2000, block=2 * HORIZON):
    """95% block-bootstrap interval for MAE(model) - MAE(zero return).

    Resamples runs of consecutive dates, because targets overlap in time and
    stocks move together on the same date.
    """
    by_date = {}
    for row, value in zip(test, predictions):
        by_date.setdefault(row["date"], []).append(abs(value - row["target"]) - abs(row["target"]))
    days = [(sum(values), len(values)) for _, values in sorted(by_date.items())]
    if len(days) < 2 * block:
        return None
    rng, results = random.Random(7), []
    for _ in range(draws):
        sample = []
        while len(sample) < len(days):
            start = rng.randrange(len(days) - block + 1)
            sample += days[start:start + block]
        sample = sample[:len(days)]
        results.append(sum(s for s, _ in sample) / sum(n for _, n in sample))
    results.sort()
    return [results[int(draws * 0.025)], results[int(draws * 0.975) - 1]]


def score(test, predictions):
    actual = [row["target"] for row in test]
    errors = [p - a for p, a in zip(predictions, actual)]
    # A zero forecast or an unchanged price has no direction to judge.
    calls = [(p > 0) == (a > 0) for p, a in zip(predictions, actual) if p != 0 and a != 0]
    return {"mae": fmean(map(abs, errors)), "rmse": math.sqrt(fmean(e * e for e in errors)),
            "direction_accuracy": fmean(calls) if calls else None,
            "mae_minus_zero_95": error_interval(test, predictions)}


def evaluate(rows, *, final_holdout=False, fit_predict=xgboost_fit_predict):
    dates = sorted({row["date"] for row in rows})
    if len(dates) < MIN_DATES:
        raise EvaluationError(f"Only {len(dates)} usable dates; at least {MIN_DATES} are needed. "
                              "Import several years of daily history first.")
    folds, holdout = windows(dates)
    tested, combined, periods = [], {}, []
    for first, last in [holdout] if final_holdout else folds:
        train, test = split(rows, first, last)
        if not final_holdout:  # The last targets of the final fold would reach into the holdout.
            test = [row for row in test if row["target_date"] < holdout[0]]
        periods.append({"train_rows": len(train), "train_last_target": max(row["target_date"] for row in train),
                        "test_from": first, "test_to": last, "test_rows": len(test)})
        tested += test
        for name, values in predict(train, test, fit_predict).items():
            combined.setdefault(name, []).extend(values)
    moved = [row["target"] > 0 for row in tested if row["target"] != 0]
    return {"evaluation": "final holdout" if final_holdout else "walk-forward validation",
            "holdout_from": holdout[0], "periods": periods, "test_rows": len(tested),
            "share_of_rises": fmean(moved) if moved else None,
            "models": {name: score(tested, values) for name, values in combined.items()}}


def load(token, read):
    quotes = read("/v1/quotes?limit=2000", token)
    tickers = sorted(row["ticker"] for row in quotes if row["ticker"] != INDEX)

    def bars(ticker):
        return clean_bars(read("/v1/bars?" + urlencode({"ticker": ticker, "interval": "1d", "limit": 5000}), token))

    return {ticker: bars(ticker) for ticker in tickers}, bars(INDEX)


def describe(report):
    lines = [f"{report['evaluation']}: {report['test_rows']} forecasts, "
             f"{report['periods'][0]['test_from']} to {report['periods'][-1]['test_to']}",
             f"{'model':<15}{'MAE':>9}{'RMSE':>9}{'direction':>11}   MAE vs zero return, 95% interval"]
    for name, s in report["models"].items():
        direction = "n/a" if s["direction_accuracy"] is None else f"{s['direction_accuracy']:.1%}"
        interval = s["mae_minus_zero_95"]
        text = "n/a" if interval is None or name == "zero_return" else f"{interval[0]:+.3%} to {interval[1]:+.3%}"
        lines.append(f"{name:<15}{s['mae']:>9.3%}{s['rmse']:>9.3%}{direction:>11}   {text}")
    if report["share_of_rises"] is not None:
        lines.append(f"Prices rose in {report['share_of_rises']:.1%} of tested cases; compare direction with this.")
    interval = report["models"]["xgboost"]["mae_minus_zero_95"]
    better = interval is not None and interval[1] < 0
    lines.append("XGBoost error is " + ("below" if better else "not clearly below") + " the zero-return baseline.")
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--final-holdout", action="store_true",
                        help="Score the most recent 20%% of dates; use once, after choices are fixed")
    args = parser.parse_args(argv)
    sys.path.insert(0, str(ROOT / "scripts"))
    from dotenv import dotenv_values
    from export_dashboard import ExportError, request_json
    token = dotenv_values(ROOT / "api" / ".env", encoding="utf-8-sig").get("API_BEARER_TOKEN")
    if not token or token.startswith("replace_"):
        print("FAIL: configure the bearer token privately in api/.env.")
        return 1
    try:
        history, index_bars = load(token, request_json)
        report = evaluate(build_rows(history, index_bars), final_holdout=args.final_holdout)
        import xgboost
    except ImportError:
        print("FAIL: install the model dependencies with: python -m pip install -r ml/requirements.txt")
        return 1
    except (EvaluationError, ExportError) as exc:
        print("FAIL:", exc)
        return 1
    if not index_bars:
        print("Note: IHSG has no stored daily bars; its features were empty.")
    report.update(created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"), horizon_sessions=HORIZON,
                  tickers={ticker: len(bars) for ticker, bars in history.items()}, index_bars=len(index_bars),
                  features=FEATURES, params=PARAMS, rounds=ROUNDS, xgboost_version=xgboost.__version__)
    target = ROOT / "ml" / "artifacts" / ("holdout.json" if args.final_holdout else "validation.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(describe(report))
    print("Report:", target.relative_to(ROOT).as_posix())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
