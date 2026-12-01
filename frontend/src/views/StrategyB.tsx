import { ArrowLeftRight, ChartSpline, Info, Receipt, ShieldCheck, Wallet } from 'lucide-react'
import type { Dashboard, Row } from '../types'
import { bp, dateRange, dayLabel, dd, int, num, pct, tone, usd, utc } from '../format'
import { EquityChart } from '../components/EquityChart'
import { Cells, Expandable, KV, Meter, Module, Pill, statusWord, toneWord } from '../components/ui'
import { Gauge, PageHeader } from '../components/widgets'

export function StrategyB({ d }: { d: Dashboard }) {
  const b = d.B
  const th = d.thresholds
  const s = d.signal
  const annual = b.switches_yr !== null && b.days >= 30
  const ddUse = b.max_dd === null ? null : Math.abs(b.max_dd)
  const rows = [...b.switch_rows].reverse()
  const swMax = th.b_switch_max_yr * 1.25
  const swTone = !annual ? 'na' : (b.switches_yr ?? 0) > th.b_switch_max_yr ? 'bad' : 'ok'
  const checkTone = b.mismatches.length ? 'bad' : b.checks ? 'ok' : 'na'
  return (
    <>
      <PageHeader title="Strategy B" sub={<>50-day trend · spot demo account{b.start && b.end ? ` · ${dateRange(b.start, b.end)}` : ''}</>} />
      <div className="grid">
        <section className="hero span-7" aria-label="B paper return">
          <div className="hero-num">{pct(b.paper_return)}</div>
          <p className="hero-cap">B paper return <span>· {b.days} day{b.days === 1 ? '' : 's'}</span></p>
          <dl className="yard">
            <div><dt>Expected, same days</dt><dd className={tone(b.expected_return)}>{pct(b.expected_return)}</dd></div>
            <div><dt>Buy &amp; hold</dt><dd className={tone(b.bh_return)}>{pct(b.bh_return)}</dd></div>
            <div><dt>Max drawdown</dt><dd>{dd(b.max_dd, 2)}</dd></div>
          </dl>
          <p className="note" style={{ marginTop: 16 }}>Long while yesterday’s close is above its 50-day average, cash otherwise. Decides at 00:01 UTC.</p>
        </section>

        <Module title="Holding" icon={Wallet} className="span-5" aside={<Pill status={b.holding} big />}>
          <div className="stat-val">{usd(b.equity)} <span className="unit">USDT</span></div>
          <p className="stat-sub">{b.equity !== null ? `${num(b.btc, 5)} BTC + ${usd(b.usdt)} USDT` : 'No equity snapshot yet'}{b.equity_ts ? ` · at ${utc(b.equity_ts)}` : ''}</p>
          <div className="gauges">
            <Gauge
              title="Close vs 50-day" price={s.b_close} avg={s.sma50} avgName="50-day"
              state={s.b && s.b !== b.holding ? <Pill status={s.b}>Signal says {statusWord(s.b).toLowerCase()}</Pill> : null}
            />
          </div>
        </Module>

        <Module title="Paper vs expected" icon={ChartSpline} className="span-12">
          <EquityChart
            label="B paper equity against the expected curve"
            series={[{ key: 'paper', name: 'B paper', pts: b.curve.paper }, { key: 'expected', name: 'B expected, same days', pts: b.curve.expected }]}
          />
        </Module>

        <Module title="Max drawdown" className="span-4 crit stretch" aside={<Pill status={ddUse === null ? 'na' : ddUse >= Math.abs(th.b_dd_max) ? 'bad' : 'ok'}>{toneWord(ddUse === null ? 'na' : ddUse >= Math.abs(th.b_dd_max) ? 'bad' : 'ok')}</Pill>}>
          <div className="stat-val">{dd(b.max_dd, 2)}</div>
          <Meter label={`Drawdown ${dd(b.max_dd)} of the ${dd(th.b_dd_max)} limit`} value={ddUse} max={Math.abs(th.b_dd_max)} tone={ddUse !== null && ddUse >= Math.abs(th.b_dd_max) ? 'bad' : 'ok'} left="0%" right={`limit ${dd(th.b_dd_max)}, the worst backtest`} />
        </Module>
        <Module title="Switches" className="span-4 crit stretch" aside={<Pill status={swTone}>{annual ? toneWord(swTone) : 'Too early'}</Pill>}>
          <div className="stat-val">{b.switches} <span className="unit">{annual ? `· ${Math.round(b.switches_yr ?? 0)} a year` : `in ${b.days} day${b.days === 1 ? '' : 's'}`}</span></div>
          <Meter
            label={annual ? `${Math.round(b.switches_yr ?? 0)} switches a year; backtest about ${th.backtest_b_switches_yr}, review above ${th.b_switch_max_yr}` : 'Too early to annualise'}
            value={annual ? b.switches_yr : null} max={swMax} tone={swTone}
            refs={[{ at: th.backtest_b_switches_yr, label: `backtest ~${th.backtest_b_switches_yr}` }, { at: th.b_switch_max_yr, label: `review ${th.b_switch_max_yr}` }]}
          />
          <p className="stat-sub">{annual ? 'Annualised from the days logged.' : 'Annualised once 30 days are logged.'}</p>
        </Module>
        <Module title="Signal check" icon={ShieldCheck} className="span-4 crit stretch" aside={<Pill status={checkTone}>{b.mismatches.length ? 'Mismatch' : toneWord(checkTone)}</Pill>}>
          <div className="stat-val">{b.checks ? `${b.checks - b.mismatches.length} of ${b.checks}` : '0'} <span className="unit">agree</span></div>
          <Cells
            label={`${b.checks - b.mismatches.length} decisions agree, ${b.mismatches.length} differ`}
            items={[...Array(Math.max(b.checks - b.mismatches.length, 0)).fill({ tone: 'ok', title: 'agrees with signals.py' }), ...b.mismatches.map((m) => ({ tone: 'bad' as const, title: `${m.day}: logged ${m.logged}, signals.py says ${m.computed}` }))]}
          />
          <p className="stat-sub">Each logged decision recomputed with signals.py on the same data.</p>
          {b.mismatches.map((m) => <p key={m.day} className="stat-sub"><strong>{m.day}</strong>: logged {m.logged}, signals.py says {m.computed}</p>)}
        </Module>

        <Module title="Costs and days" icon={Receipt} className="span-12">
          <KV
            items={[
              ['Fees paid', `${usd(b.fees)} USDT`],
              ['Slippage, real mid', bp(b.slip_real, 2)],
              ['Slippage, demo mid', bp(b.slip_demo, 2)],
              ['Days logged', String(b.days_logged)],
              ['No-trade days', String(b.no_trade)],
              ['Late runs (over 30 min)', String(b.late_runs)],
              ['Incomplete switches', String(b.incomplete)],
            ]}
          />
          <p className="foot">Negative slippage is better than mid. The backtest assumes 0.10% per switch.</p>
        </Module>

        <Module title="Switches, latest first" icon={ArrowLeftRight} className="span-12" aside={<span>last 10</span>}>
          {rows.length ? (
            <div className="list">
              {rows.map((r, i) => <SwitchRow key={`${String(r.day)}-${i}`} r={r} />)}
            </div>
          ) : <p className="note">No switches logged yet.</p>}
        </Module>

        <Module title="About these numbers" icon={Info} className="span-12">
          <div className="prose">
            <p>Equity counts only the spot account’s USDT and BTC, last logged by the bot. Binance’s Spot › Assets page also lists the demo account’s other coins (BNB, which pays the fees, and the rest). B never trades them, so they are left out on purpose.</p>
            <p>Expected is the backtest maths on the same days. B decides at 00:01 UTC on yesterday’s close.</p>
          </div>
        </Module>
      </div>
    </>
  )
}

function SwitchRow({ r }: { r: Row }) {
  return (
    <Expandable
      summary={
        <>
          <div className="grow">
            <div className="title">{dayLabel(String(r.day))} · {String(r.action ?? '')}{r.target ? ` → ${String(r.target)}` : ''}</div>
            <div className="sub num">{num(r.qty, 5)} BTC at {num(r.avg_price, 2)}</div>
          </div>
          <Pill status={String(r.status)} />
        </>
      }
    >
      <KV
        items={[
          ['Day', String(r.day)],
          ['Fee', `${num(r.fee_usdt, 2)} USDT`],
          ['Slippage, real mid', typeof r.slip_real_bp === 'number' ? bp(r.slip_real_bp, 2) : ''],
          ['Slippage, demo mid', typeof r.slip_demo_bp === 'number' ? bp(r.slip_demo_bp, 2) : ''],
          ['Close D-1', int(r.close_prev)],
          ['50-day average', int(r.sma50)],
          ['Reference price 00:00', int(r.ref_price_0000)],
          ['Held before', r.held_before ? String(r.held_before) : ''],
          ['Equity after', typeof r.equity_usdt === 'number' ? `${num(r.equity_usdt, 2)} USDT` : ''],
          ['Delay', typeof r.delay_min === 'number' ? `${num(r.delay_min, 0)} min` : ''],
          ['Note', r.note ? String(r.note) : '', 'full'],
        ]}
      />
    </Expandable>
  )
}
