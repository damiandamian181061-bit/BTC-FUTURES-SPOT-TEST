import { useState } from 'react'
import { Bell, Database, Grid3x3, ShieldAlert, Timer } from 'lucide-react'
import type { Dashboard, Row } from '../types'
import { dateLong, dayLabel, utc } from '../format'
import { killTally, runTime, scheduleOf } from '../derive'
import { Expandable, KV, Module, Pill, StatusIcon, statusWord, toneWord } from '../components/ui'
import { PageHeader } from '../components/widgets'

export function Health({ d, now }: { d: Dashboard; now: Date }) {
  const o = d.ops
  const k = killTally(d)
  const [cell, setCell] = useState<{ day: string; cmd: string } | null>(null)
  const grid = [...o.grid].reverse()
  const picked = cell ? o.grid.find((g) => g.day === cell.day)?.cells[o.cmds.indexOf(cell.cmd)] : null
  const today = now.toISOString().slice(0, 10)
  const feed = o.feed
  const intro = k.bad
    ? `${k.bad} trigger${k.bad > 1 ? 's' : ''} hit: stop and review before the next run.`
    : k.warn
      ? `${k.warn} reading${k.warn > 1 ? 's' : ''} below the line, with too few trades to call.`
      : 'Nothing triggered.'
  return (
    <>
      <PageHeader title="Health" sub="Kill switches and every scheduled run" />
      <div className="grid">
        <Module title="Kill switches" icon={ShieldAlert} className="span-12" aside={k.bad ? <Pill status="bad">{k.bad} triggered</Pill> : k.warn ? <Pill status="warn">{k.warn} on watch</Pill> : <Pill status="ok">All clear</Pill>}>
          <p className="note" style={{ marginBottom: 6 }}>{intro}</p>
          <div className="list">
            {d.kill.map((s) => (
              <Expandable
                key={s.trigger}
                summary={
                  <>
                    <div className="grow">
                      <div className="title">{s.trigger}</div>
                      <div className="sub">{s.reading}</div>
                    </div>
                    <Pill status={s.status}>{toneWord(s.status)}</Pill>
                  </>
                }
              >
                <KV items={[['If hit', s.action, 'full'], ['Current reading', s.reading, 'full']]} />
              </Expandable>
            ))}
          </div>
          <p className="foot">STRATEGY_RULES.md section 6.2. The go/no-go for A is read after 90 days of paper trading. Watch means below the line with too few trades to call.</p>
        </Module>

        <Module title="Scheduled runs" icon={Grid3x3} className="span-12" aside={o.missed ? <Pill status="bad">{o.missed} missed</Pill> : <Pill status="ok">None missed</Pill>}>
          {grid.length ? (
            <>
              <div className="table-wrap">
                <table className="rgrid">
                  <thead>
                    <tr>
                      <th className="left">Day (UTC)</th>
                      {o.cmds.map((c) => <th key={c} title={c}>{scheduleOf(c)?.short ?? c}<br /><span className="muted" style={{ fontWeight: 500 }}>{runTime(c)}</span></th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {grid.map((g) => (
                      <tr key={g.day}>
                        <td>{g.day === today ? 'Today' : dayLabel(g.day)}</td>
                        {g.cells.map((c, i) => {
                          const cmd = o.cmds[i]
                          const on = cell?.day === g.day && cell.cmd === cmd
                          return (
                            <td key={cmd}>
                              <button
                                type="button" className="cellbtn" aria-pressed={on} title={c.note}
                                aria-label={`${scheduleOf(cmd)?.label ?? cmd}, ${dateLong(g.day)}: ${statusWord(c.status)}`}
                                onClick={() => setCell(on ? null : { day: g.day, cmd })}
                              >
                                <StatusIcon status={c.status} />
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {cell && picked && (
                <div className="cell-note" role="status">
                  <strong>{scheduleOf(cell.cmd)?.label ?? cell.cmd}, {dateLong(cell.day)}</strong> · <Pill status={picked.status} />
                  <p className="muted" style={{ marginTop: 6 }}>{picked.note || 'No note logged.'}</p>
                </div>
              )}
              <div className="legend-row" aria-label="Legend">
                {['OK', 'NO_TRADE', 'MISSING', 'ERROR', 'pending', 'now', '-'].map((s) => <span key={s}><StatusIcon status={s} />{statusWord(s)}</span>)}
              </div>
            </>
          ) : <p className="note">No scheduled runs yet.</p>}
          <p className="foot">Missing means no run was logged by its time plus 20 minutes. No trade means the run refused to trade (failed data update or signal not OK): see the alerts. Select a cell for its note.</p>
        </Module>

        <Module title="Alerts" icon={Bell} className="span-7" aside={<span>latest 15</span>}>
          {o.alerts.length ? <div className="list">{o.alerts.map((r, i) => <AlertRow key={`${String(r.ts_utc)}-${i}`} r={r} />)}</div> : <p className="note">No alerts.</p>}
        </Module>

        <div className="span-5" style={{ display: 'grid', gap: 16 }}>
          <Module title="Data feed" icon={Database}>
            {feed ? (
              <>
                <div className="gauge-head"><span className="stat-val sm">{feed.run_utc}</span><Pill status={feed.status} /></div>
                <p className="stat-sub">+{feed.rows_added} rows, up to {(feed.last_new ?? '').slice(0, 16)}{feed.errors ? `. ${feed.errors}` : ''}</p>
              </>
            ) : <p className="note">No update_log.csv yet.</p>}
          </Module>
          <Module title="Counters" icon={Timer}>
            <KV
              items={[
                ['Runs logged', String(o.runs_total)],
                ['Errors, 7 days', String(o.errors_7d)],
                ['Alerts, 7 days', Object.entries(o.alerts_7d).map(([lvl, n]) => `${n} ${lvl}`).join(', ') || 'none'],
                ['Grid since', o.first_day ? dateLong(o.first_day) : 'n/a'],
              ]}
            />
          </Module>
        </div>

        {o.notes.length > 0 && (
          <Module title="Timing notes from the logs" icon={Timer} className="span-12">
            <ul className="note" style={{ paddingLeft: 18, margin: 0 }}>{o.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
          </Module>
        )}
      </div>
    </>
  )
}

function AlertRow({ r }: { r: Row }) {
  const level = String(r.level ?? '')
  return (
    <Expandable
      summary={
        <>
          <div className="grow">
            <div className="title">{String(r.command ?? '')}</div>
            <div className="sub" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{String(r.message ?? '')}</div>
          </div>
          <Pill status={level}>{level ? level.charAt(0) + level.slice(1).toLowerCase() : 'n/a'}</Pill>
        </>
      }
    >
      <KV items={[['Time', utc(String(r.ts_utc ?? ''))], ['Level', level], ['Message', String(r.message ?? ''), 'full']]} />
    </Expandable>
  )
}
