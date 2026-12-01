import { useEffect, useRef } from 'react'
import { RefreshCw, X } from 'lucide-react'
import type { Dashboard } from '../types'
import type { Source } from '../api'
import type { Theme } from '../theme'
import { bp, dateLong, hhmm, share, utc } from '../format'
import { trial } from '../derive'
import { Segmented } from '../components/ui'

export function AboutSheet({ open, onClose, d, theme, setTheme, source, fetchedAt, loading, refresh }: {
  open: boolean; onClose: () => void; d: Dashboard | null; theme: Theme; setTheme: (t: Theme) => void
  source: Source | null; fetchedAt: Date | null; loading: boolean; refresh: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  const th = d?.thresholds
  const t = d ? trial(d) : null
  return (
    <dialog
      ref={ref} className="sheet glass strong" aria-labelledby="about-h"
      onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="sheet-scroll">
        <div className="sheet-head">
          <h2 id="about-h">About &amp; settings</h2>
          <button type="button" className="icon-btn" style={{ background: 'var(--fill)' }} aria-label="Close" onClick={onClose}><X className="icon" /></button>
        </div>

        <section className="prose">
          <h3>What this is</h3>
          <p>
            A BTC trading system built as a personal project and tested with <strong>paper money</strong>: two strategies trade Binance <strong>demo</strong> accounts
            on a fixed daily schedule{d?.paper_start ? ` since ${dateLong(d.paper_start)}` : ''}. This site only reads their logs. It cannot place orders and no real money moves.
          </p>
          <p><strong>Strategy B</strong>, 50-day trend (spot): holds BTC while yesterday’s close is above its 50-day average, cash otherwise. Decides at 00:01 UTC.</p>
          <p><strong>Strategy A</strong>, evening window (futures): buys at 21:00 UTC with post-only limit orders and exits by 23:00, only when the 20:55 price is above the 200-day average.</p>
          <p><strong>Combined</strong> adds B’s and A’s daily returns, the way the backtest adds them.</p>
        </section>

        <section className="prose">
          <h3>How to read it</h3>
          <p><strong>Paper vs expected.</strong> Every curve is checked against the backtest maths run on the same days, and against simply holding BTC (buy &amp; hold).</p>
          <p><strong>A quiet day is normal.</strong> While the price is under its averages, B holds cash and A skips its window. That is the rule working, not a fault.</p>
          {th && t && (
            <p>
              <strong>Go / no-go for A</strong> after {t.length} days{t.end !== null ? ` (${dateLong(t.end)})` : ''}: fill rate at least {share(th.fill_min)}, slippage at most {th.slip_max_bp} bp against the real mid,
              and an average trade within {th.bp_tolerance} bp of the backtest’s {bp(th.backtest_a_bp)}. The kill switches on the Health page are the rulebook’s stop rules, computed daily.
            </p>
          )}
        </section>

        <section>
          <h3>Appearance</h3>
          <Segmented label="Theme" value={theme} onChange={setTheme} options={[{ id: 'system', label: 'Automatic' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} />
        </section>

        <section>
          <h3>Data</h3>
          <div className="gauge-head">
            <span className="status-line">
              <span className={`live-dot${source === 'file' ? ' file' : !source ? ' err' : ''}`} aria-hidden="true" />
              {source === 'api' ? 'Live from the API' : source === 'file' ? 'From the 23:10 UTC file (API not reachable)' : 'Not loaded'}
              {fetchedAt ? ` · fetched ${hhmm(fetchedAt)} UTC` : ''}
            </span>
            <button type="button" className="btn" onClick={refresh} disabled={loading}>
              <RefreshCw className="icon" aria-hidden="true" />{loading ? 'Refreshing' : 'Refresh'}
            </button>
          </div>
          {d && <p className="note" style={{ marginTop: 10 }}>Numbers generated {utc(d.generated_utc)}. The app re-reads them every minute and whenever you come back to it.</p>}
        </section>

        <section>
          <p className="note">
            Numbers from the btc_bot API (data/paper/*.csv and data/btc_1h.csv), rules STRATEGY_RULES.md v1.1. No parameter is tuned on data after 31 Jul 2026.
            {d ? ` Logs: ${d.paper_dir}.` : ''}
          </p>
        </section>
      </div>
    </dialog>
  )
}
