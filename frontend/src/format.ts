const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const sign = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')
const loc = (v: number, d: number) => v.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d })
const abs = (v: number, d: number) => loc(Math.abs(v), d)

export { isNum }

/** The value as shown at `d` decimals, so a sign never sits on a figure that rounds to zero ("−0.0%"). */
const shown = (v: number, d: number) => Number(v.toFixed(d))
const minus = (v: number, d: number) => (shown(v, d) < 0 ? '−' : '')

/** Signed percentage from a fraction: 0.0123 -> "+1.23%", -0.05 -> "−5.00%" (true minus sign) */
export const pct = (v: unknown, d = 2) => (isNum(v) ? `${sign(shown(v * 100, d))}${abs(v * 100, d)}%` : 'n/a')
/** Drawdown (never signed +): -0.058 -> "−5.8%" */
export const dd = (v: unknown, d = 1) => (isNum(v) ? `${minus(v * 100, d)}${abs(v * 100, d)}%` : 'n/a')
/** Unsigned share: 0.75 -> "75%" */
export const share = (v: unknown) => (isNum(v) ? `${Math.round(v * 100)}%` : 'n/a')
export const bp = (v: unknown, d = 1) => (isNum(v) ? `${sign(shown(v, d))}${abs(v, d)} bp` : 'n/a')
export const usd = (v: unknown, d = 2) => (isNum(v) ? `${minus(v, d)}${abs(v, d)}` : 'n/a')
export const num = (v: unknown, d = 2) => (isNum(v) ? `${minus(v, d)}${abs(v, d)}` : typeof v === 'string' ? v : '')
export const int = (v: unknown) => (isNum(v) ? `${minus(v, 0)}${abs(v, 0)}` : typeof v === 'string' ? v : '')

/** Tone of a signed number: up, down or flat (for colour, always alongside the sign; flat below 0.005%). */
export const tone = (v: unknown, eps = 5e-5): 'up' | 'down' | 'flat' => (!isNum(v) || Math.abs(v) < eps ? 'flat' : v > 0 ? 'up' : 'down')

/** Default table-cell formatting: numbers to 2 dp (integers as-is), strings as-is, blanks empty. */
export function cell(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (isNum(v)) return Number.isInteger(v) ? int(v) : num(v, 2)
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  return String(v)
}

const DAY_MS = 86_400_000
const opts = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions => ({ ...o, timeZone: 'UTC' })
export const dateShort = (iso: string | number) => new Date(iso).toLocaleDateString('en-GB', opts({ day: 'numeric', month: 'short' }))
export const dateLong = (iso: string | number) => new Date(iso).toLocaleDateString('en-GB', opts({ day: 'numeric', month: 'short', year: 'numeric' }))
/** "Mon 17 Nov" */
export const dayLabel = (iso: string | number) => new Date(iso).toLocaleDateString('en-GB', opts({ weekday: 'short', day: 'numeric', month: 'short' }))
/** ["Mon 17", "Nov"], so narrow screens can drop the month */
export const dayParts = (iso: string | number) => {
  const d = new Date(iso)
  return [d.toLocaleDateString('en-GB', opts({ weekday: 'short', day: 'numeric' })), d.toLocaleDateString('en-GB', opts({ month: 'short' }))] as const
}
/** "23:12" (UTC) */
export const hhmm = (iso: string | number | Date) => new Date(iso).toLocaleTimeString('en-GB', opts({ hour: '2-digit', minute: '2-digit' }))
export const utc = (iso: string | null | undefined) => {
  if (!iso) return 'n/a'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}
/** "16 Nov – 30 Nov 2026" */
export function dateRange(a: string | number, b: string | number) {
  const da = new Date(a), db = new Date(b)
  if (da.getUTCFullYear() !== db.getUTCFullYear()) return `${dateLong(a)} – ${dateLong(b)}`
  if (Math.abs(db.getTime() - da.getTime()) < DAY_MS / 2) return dateLong(a)
  return `${dateShort(a)} – ${dateLong(b)}`
}
export const hours = (v: unknown) => (isNum(v) ? `${loc(v, 1)} h` : 'n/a')
/** "3 h 12 min", "12 min", "under a minute" */
export function countdown(ms: number) {
  if (ms < 60_000) return 'under a minute'
  const m = Math.floor(ms / 60_000)
  const h = Math.floor(m / 60)
  return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`
}
/** "today", "yesterday", "3 days ago" relative to now, by UTC day */
export function daysAgo(iso: string, now: Date) {
  const d = Math.round((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.parse(iso.slice(0, 10))) / DAY_MS)
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`
}
