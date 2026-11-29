# BTC Trend + Evening-Window Strategy: Research Write-up

**Author:** Damian Craddock (analysis assisted by Claude)
**Date:** 16 November 2026; figures corrected and holdout result added 29 November 2026
**Status:** Backtest complete; paper-traded on Binance Demo since November 2026. No real money.

> **Correction: look-ahead in Strategy A's filter.** The original backtest let A trade on day D only if day D's
> *closing* price was above the 200-day average. That close comes at 00:00, three hours after the 21:00–23:00 window,
> so the filter used information from after the trade. The corrected filter compares the price at 21:00 (the close of
> the 20:00 candle) with the average of daily closes up to yesterday, as in
> [STRATEGY_RULES.md](../STRATEGY_RULES.md) sections 3.1 and 5. The two filters disagree on only 10 of 2,297 days
> (April 2020 to July 2026), but this write-up now shows the corrected results throughout:
>
> | | Original (look-ahead) | Corrected |
> |---|---|---|
> | A alone, 2023–26 | +14.0%/yr, Sharpe 1.28 | +11.2%/yr, Sharpe 1.02 |
> | A alone, whole period | +15.2%/yr, Sharpe 1.20 | +13.0%/yr, Sharpe 1.04 |
> | B + A, 2023–26 | +68.9%/yr, Sharpe 1.41 | +64.8%/yr, Sharpe 1.34 |
> | B + A, whole period | +79.2%/yr, Sharpe 1.29 | +75.9%/yr, Sharpe 1.25 |
> | Halving-cycle phases where B + A beat buy & hold | 7 of 7 | 6 of 7 |
>
> The other filtered variants in section 4.2 had the same fault and are corrected too. Buy & hold and Strategy B never
> used the faulty filter and are unchanged. The backtest's price is five minutes later than the live 20:55 check; using
> the price an hour earlier instead gives A +13.1%/yr over the whole period and +10.5%/yr in 2023–26.

---

## 1. Summary

This project started as a test of a martingale ("double after every loss") plan for daily futures trades. Simulation and real Bitcoin data showed the martingale adds risk without adding return under every direction rule tested. The research then moved to finding where a real edge exists in Bitcoin's hourly data and how to size it safely.

Two effects survived an out-of-sample test (fit on 2019–2022, tested on 2023–2026, fees included):

1. **A trend filter** (hold BTC above its 50-day moving average, cash below) keeps most of the bull-market return and avoids most of the bear-market loss.
2. **A late-evening window** (long 21:00–23:00 UTC, only when price is above its 200-day average, limit orders only) earned about 11–16% a year in backtest with a maximum drawdown around 10%: +15.6%/yr in 2020–22 and +11.2%/yr in 2023–26. The 200-day filter was picked after looking at both periods (section 4.2), so for that choice 2023–26 is not a clean out-of-sample test.

Combined as one portfolio (B as the main holding, A traded on top at 1× account size):

| Period | Buy & hold | B + A portfolio |
|---|---|---|
| 2020–22 (in-sample) | +37%/yr, max drawdown −77% | +92%/yr, max drawdown −58% |
| 2023–26 (out-of-sample) | +45%/yr, max drawdown −53% | +65%/yr, max drawdown −24% |
| Whole period (Apr 2020 – Jul 2026) | +41%/yr, max drawdown −77% | +76%/yr, max drawdown −58%, Sharpe 1.25 |

The portfolio beat buy-and-hold in six of seven halving-cycle phases; in the first year after the 2024 halving it returned +31% against +33%, with a smaller drawdown. It also finished slightly behind in calendar 2023 and 2024, and it still lost 50% in calendar 2022. It is a risk-reduction strategy around Bitcoin's trend, not a way to avoid Bitcoin's risk.

**After the research data ended** (1 August to 15 November 2026, rules unchanged), B gained 24.5% and the combination 15.8%, against 3.9% for buy & hold. **A lost 7.0%**, so adding it to B made the result worse (section 5.3).

---

## 2. Data

| Item | Detail |
|---|---|
| Instrument | Binance spot BTCUSDT |
| Frequency | 1-hour candles (open, high, low, close, volume), UTC |
| Range | 2019-10-01 00:00 to 2026-07-31 23:00 (research period; the file in the repo has since been extended) |
| Rows | 59,869 hours, no missing months, 17 small gaps (largest 6 hours) |
| Source | Binance public data (`data.binance.vision`) monthly zips, obtained via two GitHub mirrors: `Aladin000/BuyTheWeekendDip` (2019-10 to 2026-07) and `asadahmad23cse/TradeVex-Server` (2025–2026) |
| File | `data/btc_1h.csv` |
| Build script | `backend/src/btc_bot/data/build_dataset.py` (merges the monthly CSVs, de-duplicates, checks gaps) |

Daily series are built by resampling to 00:00 UTC closes. Returns are log returns throughout.

**Split:** in-sample 2019-10-01 to 2022-12-31 (28,477 hours); out-of-sample 2023-01-01 to 2026-07-31 (31,391 hours). The window hours and moving-average lengths were fixed from the in-sample period or from prior published research, then tested unchanged on the out-of-sample period. The exception is which filter to put on Strategy A's window: that was chosen looking at both periods (section 4.2).

**Fees used:** Binance USDT-margined perpetual regular-user rates. Maker 0.02% per side (0.04% round trip); taker 0.05% per side (0.10% round trip). Funding payments and slippage are **not** modelled. The 2-hour window straddles the 00:00/08:00/16:00 UTC funding times only if held past 00:00, which it never is, so funding is zero for A; B holds spot or would pay funding if run on perpetuals.

---

## 3. Part 1: Why the martingale was rejected

### 3.1 Coin-flip theory
- Bet 1 unit, double after each loss, reset after a win. With capital to survive 9 losses (1,023 units), the exact probability of a 10-loss streak is **2.0% in 50 trades, 4.4% in 100, 38.5% in 1,000, 91.4% in 5,000**.
- Expected value is exactly zero at every cap. Splitting into capped accounts changes *when* the losses arrive, not their total. Twenty 50-trade accounts have a 34% chance of at least one blow-up versus 38.5% for one 1,000-trade account.
- Capping at 5 losses: lose 31 units once per ~62 trades, win 1 unit otherwise. Still zero EV. Over 100 trades, ~47% chance of being down before costs, ~49% after a 3% cost.
- A 1:2 reward-to-risk ratio with random entries gives a 1/3 win rate and zero EV; the optional stopping theorem guarantees no sizing scheme changes this.
- Fees scale with the bet, so at small stakes (£10 on a micro future) they take 10–15% of each trade and turn zero EV negative.

### 3.2 Real-data test (daily BTC, one trade per day, 20% of account per unit, cap 5, 0.10% fee)

| Direction rule | Sizing | 2019–22 | Max DD | 2023–26 | Max DD |
|---|---|---|---|---|---|
| Always long | flat | +5% | −28% | +7% | −19% |
| Always long | doubling | +12% | −85% | +167% | −29% |
| Fade yesterday | flat | +38% | −20% | −28% | −29% |
| Fade yesterday | doubling | −62% | −85% | −68% | −72% |
| Follow yesterday | flat | −58% | −59% | −20% | −29% |
| Follow yesterday | doubling | −99% | −99% | −81% | −87% |

Doubling improved only "always long" in 2023–26, a period when BTC rose 280%; the same rule had an 85% drawdown in 2019–22. Doubling after losses means being largest during a run of losses, which in Bitcoin is usually a crash that continues.

### 3.3 Is "a loss predicts a win" true in Bitcoin?
Slightly. Lag-1 autocorrelation of daily returns: −0.085 (2019–22, significant), −0.039 (2023–26, not significant). P(up day | previous down day) = 55.9% then 52.2%. The effect is small, fading, and is a *direction* signal, not a reason to change size. A flat-size "fade yesterday" rule made +72%/yr in 2019–22 and lost 36%/yr in 2023–26: the edge did not persist.

---

## 4. Part 2: Where the edge is

### 4.1 Hour-of-day
Average return per hour was computed for both periods. The hour-by-hour pattern is mostly noise: correlation between the 2019–22 and 2023–26 hourly means is 0.03. The exception is **21:00–23:00 UTC**, positive and statistically meaningful in both periods (t ≈ 2.4 and 2.0 at 21:00; 1.0 and 3.1 at 22:00). This matches Quantpedia's published finding (Gemini data 2015–2022). Gross return ≈ +7.8 bp/day in-sample, +7.1 bp/day out-of-sample.

See `charts/hour_of_day.png` (its first-period bars start in April 2020, so they differ from the 2019–22 figures above, which start in October 2019).

**Volume does not predict return.** The five busiest hours (the 12:00 to 16:00 UTC candles, US session) averaged −0.6 bp an hour in 2023–26, though +1.4 bp in 2019–22; the highest-volume quartile of hours had the lowest mean return. The profitable 21:00–22:00 hours are among the quietest.

**Fees decide everything for the window.** At taker fees (10 bp) the window nets −2 to −3 bp/day and loses 8–10% a year. At maker fees (4 bp) it nets +3 to +4 bp/day.

### 4.2 Filters on the window (maker fee)

Corrected figures. Each filter uses only what is known at 21:00: the price then against the moving average of daily closes up to yesterday; for volatility, the 30-day volatility up to yesterday against its running median.

| Variant | 2019–22 | 2023–26 |
|---|---|---|
| 21–23 UTC every day | +14.9%/yr, DD −26%, Sharpe 0.73 | +12.1%/yr, DD −10%, Sharpe 0.88 |
| only when > 50d MA | +7.4%/yr, DD −17%, Sharpe 0.59 | +3.1%/yr, DD −9%, Sharpe 0.32 |
| **only when > 200d MA** | **+12.8%/yr, DD −10%, Sharpe 0.98** | **+11.2%/yr, DD −9%, Sharpe 1.02** |
| only on high-volatility days | +22.2%/yr, DD −10%, Sharpe 1.28 | −0.9%/yr, DD −16%, Sharpe −0.13 |

Two notes on comparing these with other figures. Sharpe here counts days without a trade as zero returns, as section 5 does; the original table left those days out, which flatters a filter that trades rarely (on that basis the corrected Sharpes are 0.86 and 0.43 for the 50-day filter, 1.51 and 1.27 for the 200-day, 1.76 and −0.34 for high volatility). And this table starts in October 2019, before a 200-day average exists, so the 200-day row's first period is lower than A's in section 5, which starts in April 2020.

The 200-day filter was chosen on the original figures, which showed it near-identical in both periods. Corrected, it is still the strongest of the three filters in 2023–26 and its Sharpe is similar in both periods. Against trading every day it gives up about 1–2 points of return a year for a higher Sharpe and, in 2019–22, a much smaller drawdown. The caution is that the choice looked at both periods: on 2019–22 alone the high-volatility filter scored higher, and it then lost money in 2023–26.

### 4.3 Trend following (daily, full-day holds)

| Variant | 2019–22 | 2023–26 |
|---|---|---|
| Buy & hold | +24%/yr, DD −77%, Sharpe 0.28 | +45%/yr, DD −53%, Sharpe 0.80 |
| Long > 200d MA, else cash | +34%/yr, DD −64%, Sharpe 0.71 | +35%/yr, DD −32%, Sharpe 0.80 |
| **Long > 50d MA, else cash** | **+61%/yr, DD −58%, Sharpe 1.04** | **+48%/yr, DD −26%, Sharpe 1.17** |
| Long > 200d MA, short below | +39%/yr, DD −82%, Sharpe 0.57 | +27%/yr, DD −47%, Sharpe 0.51 |

The 50-day long/cash version was chosen. Shorting below the average was worse in both periods: Bitcoin's bear-market rallies are violent.

### 4.4 The four-year cycle
Halvings: 11 May 2020 and 20 April 2024. The "long two years after, short two years before" story fits the 2020 cycle (+240% then −48% in year 2) but breaks on the 2024 cycle: the two "bear" years before the April 2024 halving returned +123%, and the "bull" two years after returned +17%. With two cycles in the data, the calendar rule cannot be validated. The 50-day moving average is used instead: it follows the cycle from price, with a lag, rather than predicting it from dates.

---

## 5. Part 3: The combined portfolio

### 5.1 Construction
- **Strategy B (main holding):** 100% of account in BTC when yesterday's 00:00 UTC close > 50-day simple moving average of daily closes; otherwise 100% cash/stablecoin. Taker fee charged on each switch.
- **Strategy A (overlay):** at 21:00 UTC, if the current price > 200-day SMA of daily closes up to yesterday (the bot checks at 20:55; the backtest uses the close of the 20:00 candle), buy 1× account value of BTC perpetual with a limit order (maker fee); sell at 23:00 UTC with a limit order. Otherwise no trade. Sized as a fixed fraction of current account value.
- Portfolio daily return = B return + A return (A at 1×). A "2×" variant doubles the overlay.

### 5.2 Results

| | 2020-04-17 to 2022-12-31 | 2023-01-01 to 2026-07-31 | Whole period |
|---|---|---|---|
| Buy & hold | +133% total, +36.6%/yr, DD −76.6%, Sharpe 0.45 | +280%, +45.2%/yr, DD −53.0%, Sharpe 0.80 | +786%, +41.4%/yr, DD −76.6%, Sharpe 0.60 |
| B alone | +294%, +65.9%/yr, DD −57.9%, Sharpe 1.02 | +310%, +48.2%/yr, DD −26.5%, Sharpe 1.17 | +1,514%, +55.6%/yr, DD −58.0%, Sharpe 1.07 |
| A alone (1×) | +48%, +15.6%/yr, DD −10.3%, Sharpe 1.07 | +46%, +11.2%/yr, DD −8.8%, Sharpe 1.02 | +116%, +13.0%/yr, DD −10.6%, Sharpe 1.04 |
| **B + A (1×)** | **+483%, +91.7%/yr, DD −57.9%, Sharpe 1.21** | **+498%, +64.8%/yr, DD −23.9%, Sharpe 1.34** | **+3,389%, +75.9%/yr, DD −58.0%, Sharpe 1.25** |
| B + A (2×) | +763%, +121.5%/yr, DD −58.9%, Sharpe 1.30 | +774%, +83.1%/yr, DD −22.6%, Sharpe 1.40 | +7,442%, +98.8%/yr, DD −58.9%, Sharpe 1.33 |

By halving-cycle phase (total return, worst drawdown inside the phase):

| Phase | Buy & hold | B alone | A alone | B + A |
|---|---|---|---|---|
| 2020 halving, year 1 (bull) | +550% (−25%) | +377% (−25%) | +40% (−10%) | +566% (−27%) |
| 2020 halving, year 2 (bear) | −48% (−57%) | +1% (−37%) | +4% (−7%) | +5% (−37%) |
| 2 yrs before 2024 halving (bottom) | −13% (−50%) | +2% (−33%) | +3% (−9%) | +5% (−33%) |
| 1 yr before 2024 halving (recovery) | +135% (−20%) | +120% (−15%) | +11% (−8%) | +144% (−17%) |
| 2024 halving, year 1 (bull) | +33% (−28%) | +15% (−22%) | +14% (−7%) | +31% (−20%) |
| 2024 halving, year 2 (bear) | −11% (−50%) | +13% (−25%) | +11% (−3%) | +26% (−24%) |
| Since Apr 2026 (3 months) | −15% (−29%) | −3% (−13%) | 0% | −3% (−13%) |

Calendar years, B + A vs buy & hold: 2020 +428% / +302%; 2021 +163% / +60%; **2022 −50% / −64%**; 2023 +151% / +156%; 2024 +120% / +121%; 2025 +18% / −6%; 2026 (7 months) −8% / −28%.

Operating statistics: B switches ≈ 19 times a year (≈ 2% a year in fees). A trades ≈ 216 days a year, 51.6% win rate, +5.7 bp average per trade after fees (+7.8 bp in 2020–22, +4.4 bp in 2023–26), worst single window −4.3%. A had zero trades in 2022 and 2026 because price stayed below the 200-day average.

See `charts/equity_curves.png` and `charts/drawdowns.png`.

### 5.3 After the research period: 1 August to 15 November 2026

The same code and parameters were then run on 107 days that played no part in the research.

| | Total return | Max drawdown |
|---|---|---|
| Buy & hold | +3.9% | −25.9% |
| B alone | +24.5% | −6.9% |
| **A alone (1×)** | **−7.0%** | −9.2% |
| B + A (1×) | +15.8% | −10.4% |

A traded on 84 of the 107 days, won 47.6% of those trades and averaged −8.6 bp a trade after maker fees, against +5.7 bp in the backtest (about three standard errors below it). Only 2% of 107-day windows from April 2020 to July 2026 were worse for A. In this period, adding A to B lowered the return and deepened the drawdown.

Three and a half months is too short to settle whether A's effect has gone, but the result is a warning sign. A is on probation: it stays on paper until real fills can be measured, and is stopped if its 90-day average per trade is negative for two consecutive quarters ([STRATEGY_RULES.md](../STRATEGY_RULES.md) sections 3.6 and 6.2).

See `charts/holdout_equity.png`.

---

## 6. Limitations and risks

1. **Two halving cycles.** Everything above rests on 6.8 years of data covering two cycles. Consistency across phases is encouraging, not proof.
2. **The 2024 cycle was much weaker than 2020.** Bull-year returns fell from +550% to +33%. Assume the next cycle is weaker again.
3. **Limit-order fills are assumed.** A's edge after maker fees averaged +5.7 bp a trade (+4.4 bp in 2023–26). Taker fees cost 6 bp more per round trip: had every trade been taken that way, A would have lost 0.7% a year over the whole period and 3.7% a year in 2023–26 (+3.4% a year in 2020–22). Fill rate is the single most important unknown and is the reason for the paper-trading step.
4. **Slippage and funding are not modelled.** Each is small per trade but A does ~216 trades a year.
5. **The 50-day filter whipsaws.** It still produced −50% in 2022 and a −58% drawdown in-sample. It reduces crashes; it does not prevent them.
6. **A has one explanation and could be arbitraged away.** The 21:00–23:00 UTC effect is published (Quantpedia). If enough capital trades it, it disappears, and the backtest will not warn you. Monitor A's rolling 90-day average per trade; if it goes negative for two consecutive quarters, stop A.
7. **Tail risk inside the window.** No stop-loss is used in the 2-hour window. The worst historical window was −4.3% at 1×. At 2× overlay that is −8.6% in two hours. Exchange outages during the window are a real risk; keep leverage modest.
8. **Regulation.** UK retail clients cannot legally trade crypto derivatives under the FCA ban (in force since January 2021, still in place as of October 2026). Thailand's SEC proposed a framework for retail access to overseas crypto derivatives on 31 August 2026 with no adoption date yet. Strategy B can be run legally anywhere with spot BTC. Strategy A needs futures and must wait for a legal venue. Paper trading needs no venue.

---

## 7. Reproducing the results

From the project root (in WSL on Windows):

```bash
export PYTHONPATH=backend/src
python3 -m btc_bot backtest                    # section 5, corrected; redraws three charts in charts/
python3 -m btc_bot backtest --original-filter  # section 5 as it was before the correction
python3 -m btc_bot holdout --end 2026-11-15    # section 5.3; redraws charts/holdout_equity.png
```

`backtest` cuts the data at 31 July 2026 itself. `analysis` does not, so for sections 3.3, 4.1, 4.3 and the "every day" row of 4.2 give it a cut copy:

```bash
mkdir -p /tmp/research
awk -F, 'NR==1 || substr($1,1,10) <= "2026-07-31"' data/btc_1h.csv > /tmp/research/btc_1h.csv
BTC_BOT_DATA_DIR=/tmp/research python3 -m btc_bot analysis
```

`analysis` still applies the original filters to its filtered window variants (rows A2–A4), so it prints the pre-correction values for them. The corrected rows of section 4.2 come from this script (run it with the same `PYTHONPATH`):

```python
import numpy as np, pandas as pd
from btc_bot.config import DATA_DIR
from btc_bot.strategy import signals as S

df = pd.read_csv(DATA_DIR / "btc_1h.csv", index_col=0, parse_dates=True)[:"2026-07-31"]
r = np.log(df.close).diff().dropna()
c = df.close.resample("1D").last()
w = r[r.index.hour.isin([21, 22])]
g = w.groupby(w.index.normalize())
net = g.sum()[g.count() == 2].reindex(c.index) - 0.0004      # 21:00-23:00 return after maker fee
price = S.a_proxy_price(df, c.index)                         # price at 21:00
vol = np.log(c).diff().rolling(30).std()
filters = {"> 50d MA": price > S.sma(c, 50).shift(1),
           "> 200d MA": S.a_allowed_series(df, c),
           "high-vol days": vol.shift(1) > vol.expanding().median().shift(1)}
for name, on in filters.items():
    for label, a, b in (("2019-22", None, "2022-12-31"), ("2023-26", "2023-01-01", None)):
        x = net.where(on)[a:b]
        z = x.fillna(0)                                      # days without a trade earn nothing
        eq = np.exp(z.cumsum())
        print(f"{name:14s} {label}: {eq.iloc[-1] ** (365 / len(x)) - 1:+.1%}/yr, DD {(eq / eq.cummax() - 1).min():.1%}, "
              f"Sharpe {z.mean() / z.std() * np.sqrt(365):.2f} (traded days only {x.mean() / x.std() * np.sqrt(365):.2f})")
```

No script in the repo prints sections 3.1, 3.2 and 4.4, the 10-of-2,297-days count and price-an-hour-earlier check in the correction note, A's per-trade averages by period, or the taker-fee figures in section 6. These were recomputed separately on 29 November 2026 and agree with the text. For 3.2 the reading that matches every cell is: simple returns between 00:00 closes; one unit is 20% of the current account; the stake doubles after a day the price moved against the position (before fees) and resets after a win or the fifth loss; the 0.10% fee is charged on the position size. Section 4.4 compares closes on the dates named.

Not re-checked: the fee share on a £10 micro future (3.1), and the outside facts and references (fee schedule, regulation, published research).

Charts: `equity_curves.png`, `drawdowns.png` and `holdout_equity.png` show the corrected filter, and `hour_of_day.png` does not depend on the filter.

`backend/src/btc_bot/data/build_dataset.py` (`btc-bot build-dataset`) rebuilds `data/btc_1h.csv` from the raw monthly Binance zips (not included; see section 2 for the source).

Dependencies: Python 3, pandas, numpy, matplotlib.

---

## 8. References

- Baur, Cahill, Godfrey & Liu (2019). *Bitcoin time-of-day, day-of-week and month-of-year effects in returns and trading volume.* Finance Research Letters 31, 78–92.
- Quantpedia. *Are There Seasonal Intraday or Overnight Anomalies in Bitcoin?* and *The Seasonality of Bitcoin* (quantpedia.com).
- Binance Futures fee schedule: binance.com/support/faq/360033544231.
- FCA ban on crypto derivatives for retail (PS20/10, in force 6 January 2021); The Block, 19 October 2026 update on crypto ETNs.
- Thailand SEC consultation on overseas digital-asset derivatives, 31 August 2026.
- Kelly, J. L. (1956). *A New Interpretation of Information Rate.* Bell System Technical Journal.
