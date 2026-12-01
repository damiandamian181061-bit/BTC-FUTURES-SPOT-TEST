import { CalendarRange, ChartSpline, Flag, Info, ListOrdered, MoonStar, Receipt, Scale, ShieldCheck } from 'lucide-react'
import type { Dashboard, Quarter, Row, Trade } from '../types'
import { bp, countdown, dateLong, dateRange, dayLabel, int, num, pct, share, tone, usd, utc } from '../format'
import { nextRunOf, trial } from '../derive'
import { EquityChart } from '../components/EquityChart'
import { Cells, Expandable, KV, Meter, Module, Pill, statusTone, statusWord, toneWord } from '../components/ui'
import { Gauge, PageHeader } from '../components/widgets'

/** A window as one cell: traded, skipped by the filter (quiet, not a fault), unfilled, or a problem. */
const windowTone = (s: string) => (s === 'SKIPPED_FILTER' || s === 'NO_CHANGE' ? 'idle' : statusTone(s))

export function StrategyA({ d, now }: { d: Dashboard; now: Date }) {
  const a = d.A
  const th = d.thresholds
  const s = d.signal
  const exits = Object.entries(a.exit_types).map(([k, v]) => `${k} ${v}`).join(', ') || 'none yet'
  const t = trial(d)
  const nextPre = nextRunOf('a-precheck', now)
  const rows = [...a.recent_rows].reverse()
  const trades = a.trades.slice(-15).reverse()
  const quarters: (Quarter & { source: string })[] = [
    ...a.quarters.map((q) => ({ ...q, source: 'Paper' })),
    ...a.sim_quarters.map((q) => ({ ...q, source: 'Simulated' })),
  ]
  const fillTone = a.fill_rate === null ? 'na' : a.fill_rate >= th.fill_min ? 'ok' : a.attempted < 20 ? 'warn' : 'bad'
  const slipTone = a.slip_real === null ? 'na' : a.slip_real <= th.slip_max_bp ? 'ok' : a.closed < 20 ? 'warn' : 'bad'
  const bpTone = a.avg_bp === null ? 'na' : a.avg_bp >= th.backtest_a_bp - th.bp_tolerance ? 'ok' : a.closed < 30 ? 'warn' : 'bad'
  return (
    <>
      <PageHeader title="Strategy A" sub={<>21:00–23:00 UTC window · futures demo account{a.start && a.end ? ` · ${dateRange(a.start, a.end)}` : ''}</>} />
      <div className="grid">
        <section className="hero span-7" aria-label="A paper return">
          <div className="hero-num">{pct(a.paper_return)}</div>
          <p className="hero-cap">A paper return <span>· {a.days} day{a.days === 1 ? '' : 's'}</span></p>
          <dl className="yard">
            <div><dt>Expected, same days</dt><dd className={tone(a.expected_return)}>{pct(a.expected_return)}</dd></div>
            <div><dt>Closed trades</dt><dd>{a.closed}</dd></div>
            <div><dt>Equity</dt><dd>{usd(a.equity)} <small className="muted" style={{ fontSize: 14, fontWeight: 500 }}>USDT</small></dd></div>
          </dl>
          <p className="note" style={{ marginTop: 16 }}>Post-only entry at 21:00, exit by 23:00, only when the 20:55 price is above the 200-day average.</p>
        </section>

        <Module title="Tonight’s window" icon={MoonStar} className="span-5" aside={<Pill status={s.a} big />}>
          <div className="stat-val">{countdown(nextPre - now.getTime())}</div>
          <p className="stat-sub">until the 20:55 UTC pre-check decides. {a.position ? `Open position ${num(a.position, 3)} BTC.` : 'Flat now.'}</p>
          <div className="gauges">
            <Gauge title="Price vs 200-day" state={null} price={s.a_price} avg={s.sma200} avgName="200-day" />
          </div>
          <p className="foot">{s.a_price_source ? `Price: ${s.a_price_source}.` : ''} The real 20:55 decision uses the live price.</p>
        </Module>

        <Module title="Paper vs expected" icon={ChartSpline} className="span-12">
          <EquityChart
            label="A paper equity against the expected curve"
            series={[{ key: 'paper', name: 'A paper', pts: a.curve.paper }, { key: 'expected', name: 'A expected, same days', pts: a.curve.expected }]}
          />
        </Module>

        <Module title="Go / no-go" icon={Flag} className="span-12" aside={t.end !== null ? <span>read after day {t.length}, {dateLong(t.end)}</span> : undefined}>
          <div className="grid" style={{ gap: 24 }}>
            <div className="span-4 crit">
              <div className="gauge-head"><strong>Fill rate</strong><Pill status={fillTone}>{toneWord(fillTone)}</Pill></div>
              <div className="stat-val">{share(a.fill_rate)}</div>
              <Meter label={`Fill rate ${share(a.fill_rate)}, needs ${share(th.fill_min)}`} value={a.fill_rate} max={1} mark={th.fill_min} tone={fillTone} left={`${a.filled_days}/${a.attempted} days filled`} right={`needs ≥ ${share(th.fill_min)}`} />
            </div>
            <div className="span-4 crit">
              <div className="gauge-head"><strong>Slippage vs real mid</strong><Pill status={slipTone}>{toneWord(slipTone)}</Pill></div>
              <div className="stat-val">{bp(a.slip_real, 2)}</div>
              <Meter label={`Slippage ${bp(a.slip_real, 2)}, limit ${th.slip_max_bp} bp`} value={a.slip_real === null ? null : Math.max(a.slip_real, 0)} max={th.slip_max_bp * 2} mark={th.slip_max_bp} tone={slipTone} left={`demo ${bp(a.slip_demo, 2)}`} right={`needs ≤ ${th.slip_max_bp} bp`} />
            </div>
            <div className="span-4 crit">
              <div className="gauge-head"><strong>Average per trade</strong><Pill status={bpTone}>{toneWord(bpTone)}</Pill></div>
              <div className="stat-val">{bp(a.avg_bp)}</div>
              <Meter label={`Average ${bp(a.avg_bp)}, needs at least ${bp(th.backtest_a_bp - th.bp_tolerance)}`} value={a.avg_bp === null ? null : Math.max(a.avg_bp, 0)} max={th.backtest_a_bp * 2} mark={th.backtest_a_bp - th.bp_tolerance} tone={bpTone} left={`backtest ${bp(th.backtest_a_bp)}`} right={`needs ≥ ${bp(th.backtest_a_bp - th.bp_tolerance)}`} />
            </div>
          </div>
          <p className="foot">Pill colours follow the kill switches: amber means below the line with too few trades to call. Judge fills and slippage on the REAL mid: the demo book’s spread was 0.02–4.6 bp against 0.02 bp real.</p>
        </Module>

        <Module title="Windows" icon={CalendarRange} className="span-6 stretch" aside={<span>last {a.recent_rows.length}</span>}>
          <div className="stat-val">{a.days_logged} <span className="unit">logged · {a.attempted} attempted</span></div>
          <Cells
            label={`Last ${a.recent_rows.length} windows: ${Object.entries(a.counts).map(([k, v]) => `${v} ${statusWord(k).toLowerCase()}`).join(', ') || 'none'}`}
            items={a.recent_rows.map((r) => ({ tone: windowTone(String(r.status)), title: `${String(r.day)}: ${statusWord(String(r.status))}` }))}
          />
          <div className="cells-legend" aria-hidden="true">
            <span><i style={{ background: 'var(--good)' }} />traded</span>
            <span><i style={{ background: 'var(--fill-2)', boxShadow: 'inset 0 0 0 1.5px var(--label-3)' }} />skipped by the filter</span>
            <span><i style={{ background: 'var(--warn)' }} />unfilled</span>
            <span><i style={{ background: 'var(--bad)' }} />missed, error or still open</span>
          </div>
          <p className="foot">{a.allowed} allowed by the filter, {a.counts.SKIPPED_FILTER ?? 0} skipped, {a.unfilled} unfilled. Problems: {a.missed} missed (machine off), {a.errors} errors, {a.still_open} still open after 23:00.</p>
        </Module>
        <Module title="Results" icon={Receipt} className="span-6 stretch" aside={<span>{a.closed} closed</span>}>
          <div className={`stat-val ${tone(a.pnl_usdt, 0.005)}`}>{usd(a.pnl_usdt)} <span className="unit">USDT</span></div>
          <Meter label={`Win rate ${share(a.win_rate)}`} value={a.win_rate} max={1} mark={0.5} tone={a.win_rate === null ? 'na' : 'ok'} left={`win rate ${share(a.win_rate)}`} right="half" />
          <p className="foot">Fees {usd(a.fees)} + funding {usd(a.funding)} USDT. Exits: {exits}.</p>
        </Module>
        <Module title="Against the backtest" icon={Scale} className="span-6 stretch">
          <KV
            items={[
              ['Backtest average', bp(th.backtest_a_bp)],
              ['Same days, simulated', bp(a.sim_same_days)],
              ['Execution drag', bp(a.exec_drag)],
              ['Rolling 90 days', `${bp(a.roll90_bp)} · ${a.roll90_n} trade${a.roll90_n === 1 ? '' : 's'}`],
              ['Entry slip real / demo', `${bp(a.entry_slip_real, 2)} / ${bp(a.entry_slip_demo, 2)}`],
              ['Exit slip real / demo', `${bp(a.exit_slip_real, 2)} / ${bp(a.exit_slip_demo, 2)}`],
            ]}
          />
          <p className="foot">Kill switch: the 90-day average per trade negative two quarters running.</p>
        </Module>
        <Module title="Signal check" icon={ShieldCheck} className="span-6 stretch" aside={<Pill status={a.mismatches.length ? 'bad' : a.checks ? 'ok' : 'na'}>{a.mismatches.length ? 'Mismatch' : toneWord(a.checks ? 'ok' : 'na')}</Pill>}>
          <div className="stat-val">{a.checks ? `${a.checks - a.mismatches.length} of ${a.checks}` : '0'} <span className="unit">agree</span></div>
          <Cells
            label={`${a.checks - a.mismatches.length} decisions agree, ${a.mismatches.length} differ`}
            items={[...Array(Math.max(a.checks - a.mismatches.length, 0)).fill({ tone: 'ok', title: 'agrees with signals.py' }), ...a.mismatches.map((m) => ({ tone: 'bad' as const, title: `${m.day}: logged ${m.logged}, signals.py says ${m.computed}` }))]}
          />
          <p className="stat-sub">
            Every logged 20:55 decision is recomputed with signals.py.
            {a.filter_total > 0 && ` The filter agreed with the backtest proxy (20:00 close) on ${a.filter_agree} of ${a.filter_total} days.`}
          </p>
          {a.mismatches.map((m) => <p key={m.day} className="stat-sub"><strong>{m.day}</strong>: logged {m.logged}, signals.py says {m.computed}</p>)}
        </Module>

        <Module title="Windows, latest first" icon={ListOrdered} className="span-12" aside={<span>last 15</span>}>
          {rows.length ? <div className="list">{rows.map((r, i) => <WindowRow key={`${String(r.day)}-${i}`} r={r} />)}</div> : <p className="note">No windows logged yet.</p>}
        </Module>

        {trades.length > 0 && (
          <Module title="Paper vs expected, per closed trade" className="span-12" aside={<span>bp after fees</span>}>
            <div className="list only-narrow">
              {trades.map((x) => (
                <Expandable
                  key={x.day}
                  summary={
                    <>
                      <div className="grow"><div className="title">{dayLabel(x.day)}</div><div className="sub num">expected {num(x.sim, 1)} · difference {num(x.diff, 1)}</div></div>
                      <span className={`val ${tone(x.paper)}`} style={{ fontWeight: 600 }}>{num(x.paper, 1)} bp</span>
                    </>
                  }
                >
                  <KV items={[['Fill', share(x.fill)], ['Exit', x.exit_type ? <Pill status={x.exit_type} /> : ''], ['Entry', num(x.entry, 2)], ['Exit price', num(x.exit, 2)], ['P&L', x.pnl === null ? '' : `${num(x.pnl, 2)} USDT`]]} />
                </Expandable>
              ))}
            </div>
            <div className="table-wrap only-wide">
              <table>
                <thead><tr><th className="left">Day</th><th>Paper</th><th>Expected</th><th>Difference</th><th>Fill</th><th className="left">Exit</th></tr></thead>
                <tbody>
                  {trades.map((x: Trade) => (
                    <tr key={x.day}>
                      <td className="left">{dayLabel(x.day)}</td>
                      <td className={tone(x.paper)}>{num(x.paper, 1)}</td>
                      <td>{num(x.sim, 1)}</td>
                      <td className={tone(x.diff)}>{num(x.diff, 1)}</td>
                      <td>{share(x.fill)}</td>
                      <td className="left">{x.exit_type ? <Pill status={x.exit_type} /> : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Module>
        )}

        <Module title="By quarter" className="span-12">
          {quarters.length > 0 && (
            <div className="list only-narrow">
              {quarters.map((q) => (
                <div key={`${q.source}-${q.q}`} className="list-row">
                  <div className="grow"><div className="title">{q.q}{q.done ? '' : ' (in progress)'}</div><div className="sub">{q.source} · {q.n} trades · {q.total !== undefined ? `total ${pct(q.total, 1)}` : `${num(q.usdt, 2)} USDT`}</div></div>
                  <div className={`val ${tone(q.bp)}`}>{num(q.bp, 1)}<small>bp/trade</small></div>
                </div>
              ))}
            </div>
          )}
          {quarters.length ? (
            <div className="table-wrap only-wide">
              <table>
                <thead><tr><th className="left">Quarter</th><th className="left">Source</th><th>Trades</th><th>Avg bp/trade</th><th>Total</th></tr></thead>
                <tbody>
                  {quarters.map((q) => (
                    <tr key={`${q.source}-${q.q}`}>
                      <td className="left">{q.q}{q.done ? '' : ' (in progress)'}</td>
                      <td className="left">{q.source}</td>
                      <td>{q.n}</td>
                      <td className={tone(q.bp)}>{num(q.bp, 1)}</td>
                      <td className={tone(q.total ?? q.usdt)}>{q.total !== undefined ? pct(q.total, 1) : `${num(q.usdt, 2)} USDT`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="note">No quarters yet.</p>}
          <p className="foot">Simulated rows run A’s rules on the actual candles since the holdout began ({th.holdout_start}). They are context, not paper results.</p>
        </Module>

        <Module title="About these numbers" icon={Info} className="span-12">
          <div className="prose">
            <p>Equity is the USDT that A trades with (the futures account’s USDT margin balance, last logged by the bot{a.equity_ts ? `, at ${utc(a.equity_ts)}` : ''}). Binance’s Futures › Assets page shows a larger margin balance because it also counts the demo account’s idle USDC and BTC, which A never uses. They are left out on purpose so returns are measured on the money at risk.</p>
            <p>Demo futures microstructure is not the real book: judge fills and slippage on the REAL-mid figures.</p>
          </div>
        </Module>
      </div>
    </>
  )
}

function WindowRow({ r }: { r: Row }) {
  const status = String(r.status)
  return (
    <Expandable
      summary={
        <>
          <div className="grow">
            <div className="title">{dayLabel(String(r.day))}</div>
            <div className="sub num">20:55 {int(r.price_2055)} vs 200-day {int(r.sma200)}{typeof r.pnl_bp === 'number' ? ` · ${num(r.pnl_bp, 1)} bp` : ''}</div>
          </div>
          <Pill status={status} />
        </>
      }
    >
      <KV
        items={[
          ['Allowed', r.allowed === 'True' ? 'yes' : r.allowed === 'False' ? 'no' : String(r.allowed ?? '')],
          ['Fill', typeof r.fill_rate === 'number' ? share(r.fill_rate) : ''],
          ['Entry', num(r.entry_avg, 2)],
          ['Exit', num(r.exit_avg, 2)],
          ['Exit type', r.exit_type ? <Pill status={String(r.exit_type)} /> : ''],
          ['Entry slip real', typeof r.entry_slip_real_bp === 'number' ? bp(r.entry_slip_real_bp, 2) : ''],
          ['Exit slip real', typeof r.exit_slip_real_bp === 'number' ? bp(r.exit_slip_real_bp, 2) : ''],
          ['Entry slip demo', typeof r.entry_slip_demo_bp === 'number' ? bp(r.entry_slip_demo_bp, 2) : ''],
          ['Exit slip demo', typeof r.exit_slip_demo_bp === 'number' ? bp(r.exit_slip_demo_bp, 2) : ''],
          ['Fees', typeof r.fees_usdt === 'number' ? `${num(r.fees_usdt, 4)} USDT` : ''],
          ['Funding', typeof r.funding_usdt === 'number' ? `${num(r.funding_usdt, 4)} USDT` : ''],
          ['P&L', typeof r.pnl_usdt === 'number' ? `${num(r.pnl_usdt, 2)} USDT · ${num(r.pnl_bp, 1)} bp` : ''],
          ['Note', r.note ? String(r.note) : '', 'full'],
        ]}
      />
    </Expandable>
  )
}
