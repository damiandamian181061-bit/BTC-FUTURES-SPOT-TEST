# frontend: the dashboard web app

Vite + React + TypeScript. A read-only app for the paper-trading run: how the system is performing against its
backtest and buy & hold, what B and A hold, the signal, the kill switches and every scheduled run. It never talks to
Binance and never places orders.

## Screens

| Route | Screen | What it answers |
|---|---|---|
| `#/overview` | Overview | Combined return with expected and buy & hold, signal now, performance chart, the latest day's five runs, the last 14 days, accounts, health summary |
| `#/b` | Strategy B | B's return, holding, chart, drawdown and switch counts against their limits, every switch (tap a row for all its columns) |
| `#/a` | Strategy A | A's return, tonight's filter, chart, the go/no-go criteria, every window and trade, quarters (paper and simulated) |
| `#/health` | Health | Kill switches, the run grid (tap a cell for its note), alerts, data feed |
| sheet | About & settings | What the system is (for someone seeing it for the first time), how to read it, theme, data source and refresh |

Old single-page anchors (`#signal`, `#kill`, `#ops`, ...) still land on the right screen. Laptop: a glass sidebar.
Phone and tablet: a floating tab bar and a top bar with refresh and About. "Add to Home Screen" opens it as a
standalone app (`public/manifest.webmanifest`, fetched with credentials because the site sits behind a login).

## Where the numbers come from

1. **The API** (`GET /api/dashboard`), which computes everything live from the paper logs. In Docker the API serves
   this app on the same origin; in development Vite proxies `/api` to `http://127.0.0.1:8000`.
2. **Fallback:** `data/dashboard.json`, the file the 23:10 UTC scheduled run writes. The sidebar (or About on a
   phone) shows "Live" or "From file" so you know which one you are looking at.

The app re-reads its data every minute and when you come back to the tab. `src/types.ts` mirrors the JSON (schema 1,
`payload()` in `backend/src/btc_bot/reporting/dashboard.py`). `src/derive.ts` only re-arranges payload values (which
day a curve point belongs to, the day list, the run schedule, which mirrors `RUN_TIMES` in dashboard.py).

## Run it

Everything at once, from the project root: `docker compose up -d --build`, then open http://127.0.0.1:8000.

For front-end work with hot reload (Windows PowerShell or WSL; Node 24):

```bash
cd frontend
npm install
npm run dev          # http://127.0.0.1:5173 ; double-clicking dev.cmd does the same on Windows
```
Start the API too (`docker compose up -d` or `btc-bot api`) for live numbers; without it the app shows the file.

```bash
npm run build        # type-check + bundle into dist/ (also copies dashboard.json into dist/data/)
```

## Layout

```
src/App.tsx                     shell: sky, sidebar / tab bar / top bar, hash routes, loading and error states
src/views/                      Overview, StrategyB, StrategyA, Health, AboutSheet
src/components/ui.tsx           Module (glass card), Pill, Segmented, Expandable rows, KV, Meter, status words and icons
src/components/widgets.tsx      PageHeader, TrialBar (90 days), Gauge (price vs average), RunsStrip, DaysList
src/components/EquityChart.tsx  paper / expected / buy & hold chart (Recharts)
src/components/Lens.tsx         glass refraction for the floating bars (Chromium; plain blur elsewhere)
src/api.ts                      useDashboard(): API first, file fallback, polling
src/derive.ts, src/format.ts    presentation helpers; number and date formatting (UTC throughout)
src/theme.ts                    Automatic / Light / Dark (index.html sets it before the first paint)
src/styles.css                  design tokens and layout
public/                         app icon (SVG) and web manifest
```

## Conventions

- The look is Apple-style glass: translucent modules over a sky whose colours follow the market regime
  (`html[data-regime]`: bear, bull, mixed). Light and dark come from `html[data-scheme]`.
- Series colours: paper = blue (solid with a soft fill), expected = grey dashed, buy & hold = orange dashed, in every
  chart.
- Status is never colour alone: pills and icons carry a word. Gains and losses keep their sign as well as their colour.
- Icons come from `lucide-react`; the font is SF Pro on Apple devices and Inter (self-hosted, `@fontsource-variable/inter`) elsewhere.
- Numbers are computed in Python; the front end only formats them. Add a number in `payload()`, mirror it in
  `src/types.ts`, render it in the matching view.
- Respects reduced motion and reduced transparency.
