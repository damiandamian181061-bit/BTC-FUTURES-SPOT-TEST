# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **The owner-operator.** Checks the site on a phone (a quick look, often after a Telegram alert or the 23:10 UTC
  daily summary) and on a laptop (longer reviews of tables and charts). Knows the rules by heart.
- **People the owner shows it to.** Recruiters and interviewers seeing the project as a CV piece. They have seconds,
  not minutes, and no walkthrough: they need to grasp what the system is and how it is doing.

## Product Purpose

A read-only dashboard for a BTC trading system that is paper-traded on Binance demo accounts:

- **Strategy B**, 50-day trend on the spot demo account: long while yesterday's close is above its 50-day average,
  cash otherwise. Decides at 00:01 UTC.
- **Strategy A**, the 21:00-23:00 UTC evening window on the USD-M futures demo account, only when the 20:55 price is
  above the 200-day average. Post-only entry, exit by 23:00.
- **Combined**, B's daily return plus A's, the way the backtest adds them.

It shows the signal right now, what each account holds, performance against the backtest's expected curve on the same
days and against buy & hold, the kill switches, and whether every scheduled run happened. Success: the 90-day paper
run (day 1 = 16 Nov 2026; go/no-go for A around mid-Feb 2027) can be judged honestly from this site alone.

## Positioning

The system grades itself in public against its own backtest on the same days (paper vs expected), publishes its kill
switches and go/no-go thresholds next to the live readings, and shows missed runs, errors and losing trades as plainly
as gains. A generic portfolio tracker cannot truthfully copy "expected on the same days", "signal check against
signals.py" or a run-by-run schedule grid.

## Operating Context

- The bot runs on a server by cron, UTC: b-check 00:01, a-precheck 20:55, a-enter 20:59, a-exit 22:54,
  dashboard 23:10. Telegram sends alerts and a daily summary to the owner's phone.
- The site is served by the FastAPI app behind a login. The page polls `/api/dashboard` every minute and falls back
  to `data/dashboard.json` (written at 23:10 UTC) when the API is down; it says which one it is showing.
- All times are UTC. Long quiet stretches are normal: in a bear market B holds cash and A skips every day.

## Capabilities and Constraints

- Read-only by design: no order endpoints, never talks to Binance, never places orders.
- Every number is computed in Python (`payload()`, schema 1); the front end only formats. `frontend/src/types.ts`
  mirrors the JSON. New numbers start in `payload()`, not in the front end.
- Stack: Vite + React 18 + TypeScript + Recharts, built into the Docker image the FastAPI app serves.
- Keep all detail: every number, note and ledger column stays reachable. Progressive disclosure (detail screens,
  expandable rows, info tips) is fine; deleting is not.
- Terminology to keep: B, A, Combined; LONG / CASH; ON / OFF; bull / bear rows; SKIPPED_FILTER; kill switch;
  go/no-go; REAL mid vs demo; bp (basis points); paper vs expected; buy & hold.
- Rules live in `STRATEGY_RULES.md` (v1.1). No parameter is tuned on data after 31 Jul 2026.

## Brand Commitments

- Name: "BTC paper trading". No logo.
- Voice: plain, exact, honest. Caveats are stated, not hidden; "paper, not real money" is always clear.
- Status is never colour alone: an icon and a word go with it.
- Each chart series keeps one identity (colour and line style) in every chart: paper, expected, buy & hold.
- Must not feel like a generic admin template.

## Evidence on Hand

- Real data: the live API on the server; a local copy in `data/paper/dashboard.json` (stops at 16-17 Nov 2026).
- `STRATEGY_RULES.md`, `docs/STRATEGY_WRITEUP.md`, `charts/*.png` (backtest and holdout charts).
- Absent, never to be invented: real-money results, users, testimonials, any performance figure not in the payload.

## Product Principles

1. **Performance first, always with its yardstick.** Lead with how the system is doing, never without expected and
   buy & hold beside it.
2. **A quiet day is the rule working.** Cash and skipped windows in a bear market read as calm and intended, not
   broken or empty.
3. **Everything inspectable.** Any headline number can be followed down to the ledger rows behind it.
4. **Legible to a stranger in seconds**, exact enough for the owner's daily check.
5. **Phone and laptop are equals.**

## Accessibility & Inclusion

- Status never by colour alone; light, dark and follow-the-OS themes; tabular figures for numbers.
- Respect reduced motion. Tables must stay usable on a phone without sideways scrolling for the key columns.
