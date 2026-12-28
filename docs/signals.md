# Signals

`ml/signals.py` describes the latest stored session of each stock. It needs the
daily history from `collector/sync_yahoo.py --history-from`, for the stocks and
preferably for IHSG, and a running local API. No extra packages are needed.

```powershell
.\.venv\Scripts\python.exe .\ml\signals.py
```

It writes two files:

| File | Used by | Buy/sell |
| --- | --- | --- |
| `web/data/signals.local.json` | the local dashboard; ignored by Git | yes |
| `web/data/signals.json` | the public dashboard; commit this one | left out |

## What each part means

- **Move split.** A stock's daily return is split into a market part (beta times
  the IHSG return) and the stock's own part. Beta comes from the 250 sessions
  before the one being split.
- **Unusual move.** The own part is divided by its recent volatility and plotted
  on a control chart. The limit is the level that 99% of the stock's own past
  sessions stayed within. A 3-sigma limit would raise too many alarms, because
  daily returns have fat tails.
- **Price range.** Where the price is likely to be after five sessions. The width
  comes from how large such moves were on the last 60 finished dates (conformal
  prediction). The centre is the last close, since no model here predicts
  direction. `coverage` records how often past ranges held.
- **Trend rule.** Buy while the 50-session average is above the 200-session
  average, sell while it is below. On a day with an unusual move, or when a
  stock's bars are behind the others, the state is "wait".

## How good is the trend rule?

It has not beaten buying and holding. Five rules were fixed in advance and
compared with holding on six starter stocks, with trades one session after the signal and
assumed costs of 0.15% to buy and 0.25% to sell. Data: IDX daily summaries from
[wildangunawan/Dataset-Saham-IDX](https://github.com/wildangunawan/Dataset-Saham-IDX)
(CC BY-NC 4.0), without dividends. The data is not part of this repository.

July 2020 to December 2023, used to compare the rules:

| Rule | Return a year | Worst fall | Trades per stock |
| --- | ---: | ---: | ---: |
| Buy and hold | 18.9% | -21.5% | 1 |
| 12-month momentum | 7.0% | -17.9% | 25 |
| Return after an unusual own move | 5.6% | -5.3% | 32 |
| Technical score used in `web/` | 5.5% | -18.9% | 30 |
| Price above its 200-session average | 4.3% | -18.9% | 35 |
| **50 above 200 sessions (used here)** | 3.1% | -17.6% | 6 |

The rule used here is not the best row. It was kept because it trades rarely and
is already shown as the golden and death cross in `web/`. The rule
with the smallest fall lost money on a wider list of 49 stocks.

January 2024 to February 2025, scored once: the rule lost 13.7% a year and
holding lost 17.4%. The 95% interval for the difference, -22 to +20 points,
includes zero. Over the whole span the rule clearly earned less: -1.3% a year
against 13.9% for holding, 95% interval of the difference -27 to -1.5 points. In both periods the rule's worst fall was smaller, mostly because
it held no shares about a third to a half of the time.

So read the rule as a way to limit exposure in long falls, at the price of
missing part of the rises. Every run recomputes the comparison on your stored
history and saves it as `trackRecord`, so the dashboard can show it beside the
signal.

On the same data the 80% range held in 78.8% of 6,504 past cases and the 95%
range in 93.5%.

## Before publishing buy/sell states

The public file leaves them out on purpose. [OJK Regulation (POJK) 6/2026](https://investasi.kontan.co.id/news/resmi-ojk-atur-influencer-investasi-keuangan-ini-syarat-sanksinya) covers
people who give financial information to the public, and recommending capital
market products can require an investment adviser licence. Check whether it
applies to this site before running with `--publish-actions`. The dashboard's
public build removes these states even when the file holds them. This note is not
legal advice, and the signals are not investment advice.

## Limits

- The stock list is today's list, so past results can look better than they were.
- Costs are assumptions. Price limits, lot sizes and suspensions are not modelled.
- Overlapping five-session outcomes make the coverage figures approximate.
