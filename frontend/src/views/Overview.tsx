import { useState } from 'react'
import { Activity, CalendarDays, ChartSpline, ChevronRight, Clock, HeartPulse, Info, Wallet, X } from 'lucide-react'
import type { Dashboard } from '../types'
import { dateLong, dateRange, dd, hours, num, pct, tone, usd } from '../format'
import { killTally, latestRuns, regimeName, regimeSentence } from '../derive'
import { EquityChart } from '../components/EquityChart'
import { Module, Pill, Segmented } from '../components/ui'
import { DaysList, Gauge, PageHeader, RunsStrip, TrialBar } from '../components/widgets'

const INTRO_KEY = 'btc-dashboard-intro-seen'
type Range = 'all' | '30' | '7'

export function Overview({ d, now, onAbout }: { d: Dashboard; now: Date; onAbout: () => void }) {
  const c = d.C
  const s = d.signal
  const [range, setRange] = useState<Range>('all')
  const [intro, setIntro] = useState(() => {
    try { return !localStorage.getItem(INTRO_KEY) } catch { return true }
  })
  const dismiss = () => {
    setIntro(false)
    try { localStorage.setItem(INTRO_KEY, '1') } catch { /* storage blocked */ }
  }
  const k = killTally(d)
  const runsDay = latestRuns(d)?.day
  const span =c.start && c.end ? dateRange(c.start, c.end) : null
  const longEnough = d.paper_days > 9
  const ageTone = s.data_age_h === null ? 'na' : s.data_age_h <= 3 ? 'ok' : s.data_age_h <= 12 ? 'warn' : 'bad'
  return (
    <>
      <PageHeader
        title="Overview"
        sub={d.paper_start ? <>Paper trading since {dateLong(d.paper_start)}{d.dry_run && <Pill status="warn">Dry run</Pill>}</> : 'No paper rows yet'}
        tools={<TrialBar d={d} />}
      />

      {intro && (
        <div className="banner intro glass" role="note">
          <Info className="icon" aria-hidden="true" />
          <div className="grow">
            <strong>A BTC trading system, tested with paper money</strong>
            <span className="more">Two strategies trade Binance demo accounts on a fixed daily schedule. This page measures them against their own backtest and against simply holding BTC. It is read-only and moves no real money.{' '}</span>
            <button type="button" className="btn plain" style={{ height: 28, marginTop: 8 }} onClick={onAbout}>How it works</button>
          </div>
          <button type="button" className="icon-btn close" aria-label="Dismiss the introduction" onClick={dismiss}><X className="icon" /></button>
        </div>
      )}

      <div className="grid">
        <section className="hero span-7" aria-label="Combined paper return">
          <div className="hero-num">{pct(c.paper_return)}</div>
          <p className="hero-cap">Combined paper return <span>· B + A{span ? `, ${span}` : ''}</span></p>
          <dl className="yard">
            <div><dt>Expected, same days</dt><dd className={tone(c.expected_return)}>{pct(c.expected_return)}</dd></div>
            <div><dt>Buy &amp; hold</dt><dd className={tone(c.bh_return)}>{pct(c.bh_return)}</dd></div>
            <div><dt>Max drawdown</dt><dd>{dd(c.max_dd, 2)}</dd></div>
            <div><dt>Both accounts</dt><dd>{usd(c.sum)} <small className="muted" style={{ fontSize: 14, fontWeight: 500 }}>USDT</small></dd></div>
          </dl>
        </section>

        <Module title="Signal now" icon={Activity} className="span-5 ov-signal" id="signal">
          <div className="regime">{regimeName(s)}</div>
          <p className="regime-line">{regimeSentence(s)}</p>
          <div className="gauges">
            <Gauge title="B · 50-day trend" state={<Pill status={s.b} />} price={s.b_close} avg={s.sma50} avgName="50-day" />
            <Gauge title="A · 200-day filter" state={<Pill status={s.a} />} price={s.a_price} avg={s.sma200} avgName="200-day" />
          </div>
          <p className="foot">
            <Pill status={ageTone === 'ok' ? 'ok' : ageTone === 'warn' ? 'warn' : ageTone === 'bad' ? 'bad' : null}>Candles {hours(s.data_age_h)} old</Pill>{' '}
            From the last stored candle; the real 20:55 decision uses the live price.
          </p>
        </Module>

        <Module
          title="Performance"
          icon={ChartSpline}
          className="span-12"
          aside={longEnough ? <Segmented label="Chart range" value={range} onChange={setRange} options={[{ id: '7', label: '1W' }, { id: '30', label: '1M' }, { id: 'all', label: 'All' }]} /> : undefined}
        >
          <EquityChart
            label="Combined paper equity against the expected curve and buy and hold"
            days={range === 'all' ? null : Number(range)}
            height={300}
            series={[
              { key: 'paper', name: 'Paper, B + A', pts: c.curve.paper },
              { key: 'expected', name: 'Expected, same days', pts: c.curve.expected },
              { key: 'bh', name: 'Buy & hold', pts: c.curve.bh ?? [] },
            ]}
          />
          <p className="foot">Expected is the backtest maths run on the same days. B and A are added the way the backtest adds them, so the curve does not depend on the two account sizes.</p>
        </Module>

        <Module title={runsDay === now.toISOString().slice(0, 10) ? 'Runs today' : runsDay ? `Runs on ${dateLong(runsDay)}` : 'Runs'} icon={Clock} className="span-12 ov-rest" aside={<span>UTC</span>}>
          <RunsStrip d={d} now={now} />
        </Module>

        <Module title="Last 14 days" icon={CalendarDays} className="span-7 ov-rest" aside={<span>newest first</span>}>
          <DaysList d={d} now={now} />
        </Module>

        <div className="span-5 ov-rest" style={{ display: 'grid', gap: 16 }}>
          <Module title="Accounts" icon={Wallet}>
            <div className="list">
              <a className="list-row" href="#/b">
                <div className="grow"><div className="title">B · spot</div><div className="sub">{d.B.holding === 'LONG' ? `${num(d.B.btc, 5)} BTC + ${usd(d.B.usdt)} USDT` : 'Cash'}</div></div>
                <div className="val">{usd(d.B.equity)}<small>{pct(d.B.paper_return)}</small></div>
                <ChevronRight className="icon chev" aria-hidden="true" />
              </a>
              <a className="list-row" href="#/a">
                <div className="grow"><div className="title">A · futures</div><div className="sub">{d.A.position ? `Position ${num(d.A.position, 3)} BTC` : 'Flat'}</div></div>
                <div className="val">{usd(d.A.equity)}<small>{pct(d.A.paper_return)}</small></div>
                <ChevronRight className="icon chev" aria-hidden="true" />
              </a>
            </div>
            <p className="foot">USDT. Demo coins the strategies never trade are left out on purpose.</p>
          </Module>

          <Module title="Health" icon={HeartPulse} href="#/health" aside={<ChevronRight className="icon" aria-hidden="true" />}>
            <div className="list">
              <div className="list-row">
                <div className="grow"><div className="title">Kill switches</div><div className="sub">{k.ok + k.warn + k.bad} of {d.kill.length} have data</div></div>
                {k.bad ? <Pill status="bad">{k.bad} triggered</Pill> : k.warn ? <Pill status="warn">{k.warn} on watch</Pill> : <Pill status="ok">All clear</Pill>}
              </div>
              <div className="list-row">
                <div className="grow"><div className="title">Missed runs</div><div className="sub">last 14 days</div></div>
                {d.ops.missed ? <Pill status="bad">{d.ops.missed} missed</Pill> : <Pill status="ok">None</Pill>}
              </div>
              <div className="list-row">
                <div className="grow"><div className="title">Alerts</div><div className="sub">last 7 days</div></div>
                <AlertsPill a={d.ops.alerts_7d} />
              </div>
            </div>
          </Module>
        </div>
      </div>
    </>
  )
}

function AlertsPill({ a }: { a: Record<string, number> }) {
  const err = a.ERROR ?? 0
  const warn = a.WARN ?? 0
  const other = Object.entries(a).filter(([lvl]) => lvl !== 'ERROR' && lvl !== 'WARN').reduce((n, [, v]) => n + v, 0)
  if (err) return <Pill status="bad">{err} error{err > 1 ? 's' : ''}</Pill>
  if (warn) return <Pill status="warn">{warn} warning{warn > 1 ? 's' : ''}</Pill>
  if (other) return <Pill status="na">{other} info</Pill>
  return <Pill status="ok">None</Pill>
}
