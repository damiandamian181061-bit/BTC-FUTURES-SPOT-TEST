import { useState, type ReactNode } from 'react'
import { ChevronRight, MoonStar, Sun, CloudOff, CircleSlash } from 'lucide-react'
import type { Dashboard } from '../types'
import { countdown, dateLong, dayParts, int, pct, num } from '../format'
import { dayRows, gap, latestRuns, nextRun, runTime, scheduleOf, trial, type DayRow } from '../derive'
import { KV, Pill, StatusIcon, statusTone, statusWord } from './ui'

/** Page title with its span: the guide words saying which days the numbers cover. */
export function PageHeader({ title, sub, tools }: { title: string; sub?: ReactNode; tools?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {tools && <div className="tools">{tools}</div>}
    </div>
  )
}

/** The 90-day paper trial as a fixed-length budget of 90 segments. */
export function TrialBar({ d }: { d: Dashboard }) {
  const t = trial(d)
  return (
    <div className="trial" aria-label={`Paper trial day ${t.day} of ${t.length}`}>
      <div className="trial-bar" aria-hidden="true">
        {Array.from({ length: t.length }, (_, i) => <i key={i} className={i + 1 < t.day ? 'done' : i + 1 === t.day ? 'today' : ''} />)}
      </div>
      <div className="trial-meta">
        <span>Day {t.day} of {t.length}</span>
        {t.end !== null && <span>Day {t.length}: {dateLong(t.end)}</span>}
      </div>
    </div>
  )
}

/** Price against its moving average: the dot sits left of the mark when the price is under it. */
export function Gauge({ title, state, price, avg, avgName }: { title: string; state: ReactNode; price: number | null; avg: number | null; avgName: string }) {
  const g = gap(price, avg)
  const pos = g === null ? 50 : 50 + Math.max(-1, Math.min(1, g / 0.4)) * 46
  return (
    <div>
      <div className="gauge-head"><strong>{title}</strong>{state}</div>
      <div className="gauge-track" role="img" aria-label={g === null ? `${title}: no data` : `${title}: price ${pct(Math.abs(g), 1).replace('+', '')} ${g < 0 ? 'below' : 'above'} the ${avgName}`}>
        <span className="avg" />
        {g !== null && <span className="dot" style={{ left: `${pos}%` }} />}
      </div>
      <div className="gauge-meta">
        <span className="num">{int(price)} vs {avgName} {int(avg)}</span>
        <span>{g === null ? 'n/a' : `${pct(Math.abs(g), 1).replace('+', '')} ${g < 0 ? 'below' : 'above'}`}</span>
      </div>
    </div>
  )
}

/** The latest day's five runs in the rhythm of an hourly forecast, with the next one marked. */
export function RunsStrip({ d, now }: { d: Dashboard; now: Date }) {
  const latest = latestRuns(d)
  const next = nextRun(now)
  const today = now.toISOString().slice(0, 10)
  const isToday = latest?.day === today
  if (!latest) return <p className="note">No scheduled runs logged yet.</p>
  return (
    <>
      <div className="runs" role="list">
        {latest.runs.map(({ cmd, cell }) => {
          const s = scheduleOf(cmd)
          const isNext = isToday && next.cmd === cmd && new Date(next.at).toISOString().slice(0, 10) === today
          const state = isNext ? `in ${countdown(next.at - now.getTime())}` : cell.status === 'pending' && isToday ? 'Later today' : statusWord(cell.status)
          return (
            <div key={cmd} className={`run${isNext ? ' next' : ''}`} role="listitem" title={cell.note}>
              <time>{runTime(cmd)}</time>
              <StatusIcon status={cell.status} />
              <span className="name">{s?.label ?? cmd}</span>
              <span className="state">{state}</span>
            </div>
          )
        })}
      </div>
      {!isToday && (
        <p className="foot">
          That is the last day in the data. Next: {scheduleOf(next.cmd)?.label} at {runTime(next.cmd)} UTC, in {countdown(next.at - now.getTime())}.
        </p>
      )}
    </>
  )
}

/** A's window outcome as an icon: traded, skipped by the filter, or a problem. */
function DayIcon({ r }: { r: DayRow }) {
  const st = r.a ? String(r.a.status ?? '') : ''
  const bad = r.runs.some((x) => statusTone(x.cell.status) === 'bad')
  if (bad) return <CloudOff className="icon ico-bad" role="img" aria-label="A run was missed or failed" />
  if (st === 'CLOSED' || st === 'ENTERED') return <MoonStar className="icon ico-ok" role="img" aria-label="A traded the window" />
  if (st === 'SKIPPED_FILTER') return <CircleSlash className="icon ico-na" role="img" aria-label="A skipped by the filter" />
  if (r.b === 'LONG') return <Sun className="icon ico-ok" role="img" aria-label="B held BTC" />
  return <CircleSlash className="icon ico-na" role="img" aria-label="No trade" />
}

/** Newest day first: the system's move next to BTC's, in the rhythm of a ten-day forecast. Each row opens. */
export function DaysList({ d, now, n = 14 }: { d: Dashboard; now: Date; n?: number }) {
  const rows = dayRows(d, n)
  const [open, setOpen] = useState<string | null>(null)
  const scale = Math.max(0.02, ...rows.map((r) => Math.abs(r.btc ?? 0)))
  const today = now.toISOString().slice(0, 10)
  if (!rows.length) return <p className="note">No days logged yet.</p>
  return (
    <div>
      <div className="days-head" aria-hidden="true"><span>Day</span><span /><span>System</span><span /><span>BTC</span><span /></div>
      <div className="days">
        {rows.map((r) => {
          const isOpen = open === r.day
          const w = r.btc === null ? 0 : (Math.abs(r.btc) / scale) * 50
          return (
            <div key={r.day} className="day-row">
              <button type="button" className="day-btn" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.day)}>
                <span className="when">{r.day === today ? 'Today' : <>{dayParts(r.day)[0]}<span className="mon"> {dayParts(r.day)[1]}</span></>}</span>
                <span className="ico"><DayIcon r={r} /></span>
                <span className={`sys ${r.sys === null ? '' : r.sys > 0 ? 'up' : r.sys < 0 ? 'down' : ''}`}>{r.sys === null ? '–' : pct(r.sys)}</span>
                <span className="move-bar" role="img" aria-label={r.btc === null ? 'BTC move not available' : `BTC ${pct(r.btc)}`}>
                  {r.btc !== null && r.btc !== 0 && <i className={r.btc > 0 ? 'up' : 'down'} style={{ width: `${w}%` }} />}
                </span>
                <span className={`btc ${r.btc === null ? '' : r.btc > 0 ? 'up' : r.btc < 0 ? 'down' : ''}`}>{r.btc === null ? '–' : pct(r.btc, 1)}</span>
                <ChevronRight className="icon chev" aria-hidden="true" />
              </button>
              {isOpen && (
                <div className="detail">
                  <KV
                    items={[
                      ['Day', dateLong(r.day)],
                      ['B held', r.b ? <Pill status={r.b} icon={false} /> : 'n/a'],
                      ['A window', r.a ? <Pill status={String(r.a.status)} /> : 'nothing logged'],
                      ['A price 20:55', r.a ? int(r.a.price_2055) : ''],
                      ['A vs 200-day', r.a ? int(r.a.sma200) : ''],
                      ['A P&L', r.a && typeof r.a.pnl_bp === 'number' ? `${num(r.a.pnl_bp, 1)} bp · ${num(r.a.pnl_usdt, 2)} USDT` : ''],
                      ['System that day', r.sys === null ? 'first day: the baseline' : pct(r.sys, 3)],
                      ['BTC that day', r.btc === null ? '' : pct(r.btc, 2)],
                      ['A note', r.a?.note ? String(r.a.note) : '', 'full'],
                    ]}
                  />
                  {r.runs.length > 0 && (
                    <div className="runs-mini" aria-label="Scheduled runs that day">
                      {r.runs.map(({ cmd, cell }) => (
                        <span key={cmd} title={cell.note}><StatusIcon status={cell.status} />{scheduleOf(cmd)?.label ?? cmd} · {statusWord(cell.status)}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
