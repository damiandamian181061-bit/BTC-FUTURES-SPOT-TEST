// Presentation-only views of the payload: which day a curve point belongs to, the day-by-day list, the run schedule.
// No new figures are invented here; every number is a payload value or a ratio of two payload values.
import type { Dashboard, GridCell, Point, Row, SignalState } from './types'

const DAY_MS = 86_400_000

/** The five scheduled runs, UTC. Mirrors RUN_TIMES in backend/src/btc_bot/reporting/dashboard.py (keep in step). */
export const SCHEDULE = [
  { cmd: 'b-check', label: 'B check', short: 'B', h: 0, m: 1 },
  { cmd: 'a-precheck', label: 'A pre-check', short: 'Pre', h: 20, m: 55 },
  { cmd: 'a-enter', label: 'A entry', short: 'Entry', h: 21, m: 0 },
  { cmd: 'a-exit', label: 'A exit', short: 'Exit', h: 22, m: 55 },
  { cmd: 'dashboard', label: 'Report', short: 'Report', h: 23, m: 10 },
] as const
export type Cmd = (typeof SCHEDULE)[number]['cmd']
export const scheduleOf = (cmd: string) => SCHEDULE.find((s) => s.cmd === cmd)
export const runTime = (cmd: string) => {
  const s = scheduleOf(cmd)
  return s ? `${String(s.h).padStart(2, '0')}:${String(s.m).padStart(2, '0')}` : ''
}

/** The next scheduled run after `now` and when it is due. */
export function nextRun(now: Date) {
  const day0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  for (const k of [0, 1]) {
    for (const s of SCHEDULE) {
      const at = day0 + k * DAY_MS + (s.h * 60 + s.m) * 60_000
      if (at > now.getTime()) return { ...s, at }
    }
  }
  return { ...SCHEDULE[0], at: day0 + DAY_MS + 60_000 }
}

/** When one command is next due after `now`. */
export function nextRunOf(cmd: string, now: Date) {
  const s = scheduleOf(cmd) ?? SCHEDULE[0]
  const at = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + (s.h * 60 + s.m) * 60_000
  return at > now.getTime() ? at : at + DAY_MS
}

export type Regime ='bull' | 'bear' | 'mixed' | 'unknown'
export function regimeOf(s: SignalState | undefined): Regime {
  if (!s || (s.b === null && s.a === null)) return 'unknown'
  if (s.b === 'LONG' && s.a === 'ON') return 'bull'
  if (s.b === 'CASH' && s.a === 'OFF') return 'bear'
  return 'mixed'
}
/** "Bear" from "bear (B cash, A off)", the portfolio row as the rulebook names it. */
export function regimeName(s: SignalState) {
  if (!s.state) return 'No signal'
  const n = s.state.split(' (')[0]
  return n.charAt(0).toUpperCase() + n.slice(1)
}
export function regimeSentence(s: SignalState) {
  const b = s.b === 'LONG' ? 'B holds BTC' : s.b === 'CASH' ? 'B holds cash' : 'B has no signal'
  const a = s.a === 'ON' ? 'A trades tonight’s window' : s.a === 'OFF' ? 'A sits out tonight' : 'A has no signal'
  const tail = s.b === 'CASH' && s.a === 'OFF' ? '. Nothing trades while the price is under both averages: that is the rule working.' : '.'
  return `${b} and ${a}${tail}`
}

/** price / average - 1, the distance the gauges draw. */
export const gap = (price: number | null, avg: number | null) => (price !== null && avg !== null && avg !== 0 ? price / avg - 1 : null)

/** Curve points are stamped at the midnight that ENDS the day (dashboard.py span_stats): label = stamp - 1 day. */
const dayOfPoint = (iso: string) => new Date(Date.parse(iso) - DAY_MS).toISOString().slice(0, 10)

function dailyMoves(pts: Point[] | undefined) {
  const out = new Map<string, number>()
  if (!pts) return out
  const sorted = [...pts].sort((a, b) => Date.parse(a[0]) - Date.parse(b[0]))
  for (let i = 1; i < sorted.length; i++) {
    const [t, v] = sorted[i]
    const prev = sorted[i - 1][1]
    if (prev) out.set(dayOfPoint(t), v / prev - 1)
  }
  return out
}

/** B's target on a day, from the switch rows (last 10 switches) and the current holding. */
function bHoldingOn(day: string, d: Dashboard): string | null {
  const rows = [...d.B.switch_rows].sort((a, b) => String(a.day).localeCompare(String(b.day)))
  if (!rows.length) return d.B.holding
  let held: string | null = null
  for (const r of rows) if (String(r.day) <= day) held = typeof r.target === 'string' ? r.target : held
  if (held) return held
  const before = rows[0].held_before
  return before === 'LONG' || before === 'CASH' ? before : null
}

export interface DayRow {
  day: string
  sys: number | null
  btc: number | null
  b: string | null
  a: Row | null
  runs: { cmd: string; cell: GridCell }[]
}

/** One row per day, newest first: the system's move, BTC's move, what B held, A's window, the five runs. */
export function dayRows(d: Dashboard, n = 14): DayRow[] {
  const sys = dailyMoves(d.C.curve.paper)
  const btc = dailyMoves(d.C.curve.bh)
  const aByDay = new Map(d.A.recent_rows.map((r) => [String(r.day), r]))
  const gridByDay = new Map(d.ops.grid.map((g) => [g.day, g.cells]))
  const days = new Set<string>([...gridByDay.keys(), ...sys.keys()])
  if (!days.size && d.paper_start) days.add(d.paper_start.slice(0, 10))
  return [...days]
    .sort((a, b) => b.localeCompare(a))
    .slice(0, n)
    .map((day) => ({
      day,
      sys: sys.get(day) ?? null,
      btc: btc.get(day) ?? null,
      b: bHoldingOn(day, d),
      a: aByDay.get(day) ?? null,
      runs: (gridByDay.get(day) ?? []).map((cell, i) => ({ cmd: d.ops.cmds[i] ?? '', cell })),
    }))
}

/** The latest day in the run grid, with each cell named by its command. */
export function latestRuns(d: Dashboard) {
  const g = d.ops.grid[d.ops.grid.length - 1]
  if (!g) return null
  return { day: g.day, runs: g.cells.map((cell, i) => ({ cmd: d.ops.cmds[i] ?? '', cell })) }
}

/** Paper-trial progress: day N of 90 and the date of day 90. */
export function trial(d: Dashboard, length = 90) {
  const start = d.paper_start ? Date.parse(d.paper_start) : null
  return {
    day: Math.min(d.paper_days, length),
    length,
    start,
    end: start !== null ? start + (length - 1) * DAY_MS : null,
  }
}

/** Kill-switch tally for the summary rows. */
export function killTally(d: Dashboard) {
  const t = { ok: 0, warn: 0, bad: 0, na: 0 }
  for (const k of d.kill) t[k.status] += 1
  return t
}
