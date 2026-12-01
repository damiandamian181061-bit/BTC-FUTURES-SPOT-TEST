import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, CircleCheck, CircleDashed, CircleMinus, CircleX, Clock, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cell } from '../format'

export type Tone = 'ok' | 'warn' | 'bad' | 'na'

/** Tone for any status word the Python side emits (kill switches, run grid, ledger statuses). */
export function statusTone(s: string | null | undefined): Tone {
  switch (s) {
    case 'ok': case 'OK': case 'now': case 'CLOSED': case 'ENTERED': case 'ALLOWED': case 'SWITCHED': case 'MAKER': case 'LONG': case 'ON': case 'INFO': case 'NO_NEW':
      return 'ok'
    case 'warn': case 'NO_TRADE': case 'UNFILLED': case 'MIXED': case 'MARKET': case 'WARN':
      return 'warn'
    case 'bad': case 'MISSED': case 'ERROR': case 'MISSING': case 'STILL_OPEN': case 'MISSED_MACHINE_OFF': case 'SWITCH_INCOMPLETE': case 'FAILED': case 'NO_NETWORK':
      return 'bad'
    default:
      return 'na'
  }
}

const TONE_ICON: Record<Tone, LucideIcon> = { ok: CircleCheck, warn: TriangleAlert, bad: CircleX, na: CircleMinus }
/** Icon for a run-grid cell, so "not yet" (pending) reads differently from "not counted". */
export function statusIcon(s: string | null | undefined): LucideIcon {
  if (s === 'pending') return Clock
  if (s === 'now') return CircleDashed
  return TONE_ICON[statusTone(s)]
}

/** Human word for the raw status codes, keeping the code itself in the title for the owner. */
const WORDS: Record<string, string> = {
  SKIPPED_FILTER: 'Skipped', NO_CHANGE: 'No change', MISSED_MACHINE_OFF: 'Missed', SWITCH_INCOMPLETE: 'Incomplete', STILL_OPEN: 'Still open',
  NO_TRADE: 'No trade', pending: 'Pending', now: 'Running', '-': 'Not counted', MISSING: 'Missing', OK: 'OK', ERROR: 'Error',
  CLOSED: 'Closed', ENTERED: 'Entered', UNFILLED: 'Unfilled', SWITCHED: 'Switched', MAKER: 'Maker', MARKET: 'Market', MIXED: 'Mixed',
  WARN: 'Warning', INFO: 'Info', LONG: 'Long', CASH: 'Cash', ON: 'On', OFF: 'Off',
}
export const statusWord = (s: string | null | undefined) => (s ? WORDS[s] ?? s : 'n/a')
/** The kill-switch words for a tone (STRATEGY_RULES 6.2: WATCH = below the line, too few trades to call). */
export const toneWord = (t: Tone) => ({ ok: 'OK', warn: 'Watch', bad: 'Triggered', na: 'No data yet' })[t]

/** Status pill: colour + icon + word, never colour alone. */
export function Pill({ status, children, big, title, icon = true }: { status?: string | null; children?: ReactNode; big?: boolean; title?: string; icon?: boolean }) {
  const tone = statusTone(status)
  const Icon = statusIcon(status)
  return (
    <span className={`pill ${tone}${big ? ' big' : ''}`} title={title ?? (status && WORDS[status] ? status : undefined)}>
      {icon && <Icon className="icon" aria-hidden="true" />}
      {children ?? statusWord(status)}
    </span>
  )
}

export function StatusIcon({ status, label }: { status: string | null | undefined; label?: string }) {
  const Icon = statusIcon(status)
  return <Icon className={`icon ico-${statusTone(status)}`} role="img" aria-label={label ?? statusWord(status)} />
}

/** A glass module: the heading is the module's own title (an icon and a word), never a label above another heading. */
export function Module({ title, icon: Icon, aside, children, className = '', id, href }: {
  title: string; icon?: LucideIcon; aside?: ReactNode; children: ReactNode; className?: string; id?: string; href?: string
}) {
  const head = (
    <header>
      <h2 id={id ? `${id}-h` : undefined}>{Icon && <Icon className="icon" aria-hidden="true" />}{title}</h2>
      {aside && <div className="aside">{aside}</div>}
    </header>
  )
  if (href) {
    return (
      <a href={href} className={`module glass ${className}`} aria-labelledby={id ? `${id}-h` : undefined}>
        {head}
        {children}
      </a>
    )
  }
  return (
    <section className={`module glass ${className}`} id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      {head}
      {children}
    </section>
  )
}

/** Segmented control with a sliding glass thumb. */
export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string
}) {
  const idx = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      <span className="seg-thumb" aria-hidden="true" style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${idx * 100}%)` }} />
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  )
}

/** A row that opens to show everything behind it. */
export function Expandable({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" className="row-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {summary}
        <ChevronRight className="icon chev" aria-hidden="true" />
      </button>
      {open && <div className="detail">{children}</div>}
    </div>
  )
}

/** Key/value grid for detail panels; blanks are dropped so a row only shows what it logged. */
export function KV({ items }: { items: [string, ReactNode, ('wide' | 'full')?][] }) {
  const shown = items.filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== 'n/a')
  if (!shown.length) return <p className="note">Nothing else logged for this row.</p>
  return (
    <dl className="kv">
      {shown.map(([k, v, kind]) => (
        <div key={k} className={kind === 'full' ? 'full' : undefined}>
          <dt>{k}</dt>
          <dd className={kind ? 'wide' : undefined}>{typeof v === 'string' || typeof v === 'number' ? cell(v) : v}</dd>
        </div>
      ))}
    </dl>
  )
}

const at = (v: number, max: number) => `${Math.min(Math.max(v / max, 0), 1) * 100}%`

/** A measured bar with threshold marks (fill rate against 80%, drawdown against its limit, switches against two lines). */
export function Meter({ value, max = 1, mark, refs, tone = 'na', left, right, label }: {
  value: number | null; max?: number; mark?: number; refs?: { at: number; label: string }[]; tone?: Tone
  left?: ReactNode; right?: ReactNode; label: string
}) {
  return (
    <>
      <div className="meter" role="img" aria-label={label}>
        {value !== null && <i className={tone} style={{ width: at(value, max) }} />}
        {mark !== undefined && <b style={{ left: at(mark, max) }} />}
        {refs?.map((r) => <b key={r.label} className="ref" style={{ left: at(r.at, max) }} />)}
      </div>
      {refs && <div className="meter-marks" aria-hidden="true">{refs.map((r) => <span key={r.label} style={{ left: at(r.at, max) }}>{r.label}</span>)}</div>}
      {(left || right) && <div className="meter-legend"><span>{left}</span><span>{right}</span></div>}
    </>
  )
}

/** One square per logged item, newest last, so a run of results reads at a glance. */
export function Cells({ items, label }: { items: { tone: Tone | 'idle'; title: string }[]; label: string }) {
  if (!items.length) return null
  return (
    <div className="cells" role="img" aria-label={label}>
      {items.map((c, i) => <i key={i} className={c.tone} title={c.title} />)}
    </div>
  )
}

/** Keeps a sliding thumb under the active item of a vertical list (sidebar). */
export function useThumb(count: number, active: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [y, setY] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current?.querySelectorAll('a')[active] as HTMLElement | undefined
    if (el) setY(el.offsetTop)
  }, [active, count])
  return { ref, y }
}
