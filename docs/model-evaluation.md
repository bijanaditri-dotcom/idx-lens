# Model evaluation

`ml/evaluate.py` measures whether an XGBoost prototype predicts better than
simple baselines. It does not add forecasts to the API or the dashboard. No
result is recorded here yet: run it on your own stored history first.

## Run

The database needs several years of daily (`1d`) bars for each stock, and
preferably IHSG. Keep the API running, then from the repository root:

```powershell
.\.venv\Scripts\python.exe -m pip install -r ml\requirements.txt
.\.venv\Scripts\python.exe .\ml\evaluate.py
```

The report is saved to `ml/artifacts/validation.json`, which Git ignores.

## What is predicted

For each stock and date, the target is the adjusted return over that stock's
next five trading sessions, issued after the session closes. Inputs are returns
over 1, 5 and 20 sessions, 20-session volatility, volume and price against their
20-session means, IHSG returns, the return relative to IHSG, and the mean
five-session return of the other stocks. Missing inputs stay empty.

## How it is tested

- The most recent 20% of dates form the holdout. The normal run neither trains
  on it nor scores it.
- Earlier dates are tested in four consecutive windows. Each window trains only
  on rows whose five-session target ended before the window began. All stocks
  share the same date splits.
- Baselines: a zero return, and the mean return of the training rows.
- Model settings are fixed in the script. Nothing is tuned automatically.

When all choices are final, score the holdout once:

```powershell
.\.venv\Scripts\python.exe .\ml\evaluate.py --final-holdout
```

If features or settings change after that, the holdout is no longer untouched.
Use newer dates for the next final check.

## Reading the output

| Column | Meaning |
| --- | --- |
| MAE, RMSE | Average size of the forecast error, in return percentage points. Lower is better. |
| direction | Share of rises and falls called correctly. Compare it with the share of rises printed below the table. |
| MAE vs zero return | 95% interval for the model's MAE minus the zero-return MAE. The model is better only when the whole interval is below zero. |

The interval resamples blocks of ten consecutive dates, because five-session
targets overlap and stocks move together. It is approximate.

## Limits

- The stock list is today's list, so past results can look better than they
  would have at the time (survivorship).
- Trading costs, price limits and suspensions are not modelled.
- Yahoo revises adjusted prices, so results can change after a new import.
- A lower error than the baseline is not evidence of a profitable strategy.
