import { useId } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import type { Point } from '../types'
import { dateLong, dateShort } from '../format'

export type SeriesKey = 'paper' | 'expected' | 'bh'
export interface Series { key: SeriesKey; name: string; pts: Point[] }
interface RowT { t: number; paper?: number; expected?: number; bh?: number }

const DAY = 86_400_000
const fmt = (v: number, dec: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dec)}%`

/** 1 / 2 / 2.5 / 5 x 10^n: the smallest clean step giving about n ticks over `span`. */
function niceStep(span: number, n = 4) {
  const raw = Math.max(span, 1e-9) / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 2.5, 5, 10]) if (raw <= m * mag) return m * mag
  return 10 * mag
}

/** A y range around the data and the 0% baseline, on clean ticks (Recharts' auto domain misfires on one point). */
function yScale(vals: number[]) {
  const minV = Math.min(0, ...vals)
  const maxV = Math.max(0, ...vals)
  const pad = Math.max((maxV - minV) * 0.12, 0.25)
  const step = niceStep(maxV - minV + 2 * pad)
  const lo = Math.floor((minV - pad) / step) * step
  const hi = Math.ceil((maxV + pad) / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(Number(v.toFixed(6)))
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : 2
  return { lo, hi, ticks, dec }
}

/** Points inside the last `days` days of the longest series, rebased so the window starts at 0%. */
function windowed(series: Series[], days: number | null) {
  if (!days) return series
  const end = Math.max(...series.flatMap((s) => s.pts.map(([t]) => Date.parse(t))))
  const from = end - days * DAY
  return series.map((s) => {
    const pts = s.pts.filter(([t]) => Date.parse(t) >= from)
    const base = pts[0]?.[1]
    return { ...s, pts: base ? pts.map(([t, v]) => [t, v / base] as Point) : pts }
  })
}

/**
 * Growth since the start of the window: paper (solid with a soft fill), expected (dashed grey), buy & hold (dashed
 * orange). Colours come from the c-* classes, so both themes stay in step with the series tokens.
 */
export function EquityChart({ series, height = 280, days = null, label }: { series: Series[]; height?: number; days?: number | null; label: string }) {
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const live = windowed(series.filter((s) => s.pts.length > 0), days).filter((s) => s.pts.length > 0)
  // the legend names every series from day 1, so the yardsticks are known before their curves exist
  const legend = series.length > 1 && (
    <figcaption className="chart-legend">
      {series.map((s) => <span key={s.key}><i className={`key ${s.key === 'paper' ? '' : s.key}`} aria-hidden="true" />{s.name}</span>)}
    </figcaption>
  )
  const points = new Set(live.flatMap((s) => s.pts.map(([t]) => t))).size
  if (points < 2) {
    const first = live.find((s) => s.key === 'paper')?.pts[0]
    return (
      <figure style={{ margin: 0 }} aria-label={label}>
        {legend}
        <div className="chart-empty" style={{ minHeight: 120 }}>
          <p>
            <strong>{first ? `One daily snapshot so far: ${dateLong(Date.parse(first[0]) - DAY)}` : 'No equity history yet'}</strong>
            The curves draw from the second daily snapshot, against the same days for every line.
          </p>
        </div>
      </figure>
    )
  }
  const byT = new Map<number, RowT>()
  for (const s of live) {
    for (const [iso, v] of s.pts) {
      const t = Date.parse(iso)
      const row = byT.get(t) ?? { t }
      row[s.key] = (v - 1) * 100
      byT.set(t, row)
    }
  }
  const rows = [...byT.values()].sort((a, b) => a.t - b.t)
  const single = rows.length === 1
  const vals = rows.flatMap((r) => [r.paper, r.expected, r.bh]).filter((v): v is number => v !== undefined)
  const { lo, hi, ticks, dec } = yScale(vals)
  const has = (k: SeriesKey) => live.some((s) => s.key === k)
  return (
    <figure style={{ margin: 0 }} aria-label={label}>
      {legend}
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={rows} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="paper-fill-top" />
              <stop offset="100%" className="paper-fill-bottom" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="t" type="number" scale="time" tickLine={false} axisLine={false} minTickGap={56} tickMargin={8}
            domain={single ? [rows[0].t - DAY, rows[0].t + DAY] : ['dataMin', 'dataMax']}
            tickFormatter={(t: number) => dateShort(t - DAY)}
          />
          <YAxis width={52} axisLine={false} tickLine={false} domain={[lo, hi]} ticks={ticks} tickFormatter={(v: number) => fmt(v, dec)} />
          <ReferenceLine y={0} />
          <Tooltip content={<ChartTip series={live} dec={dec} />} isAnimationActive={false} cursor={{ strokeDasharray: '3 3' }} />
          {has('paper') && (
            <Area
              dataKey="paper" className="c-paper" type="monotone" strokeWidth={2.5} fill={`url(#${gid})`} baseValue={lo}
              connectNulls isAnimationActive={false} dot={single ? { r: 4.5, strokeWidth: 2 } : false} activeDot={{ r: 5, strokeWidth: 2 }}
            />
          )}
          {(['expected', 'bh'] as const).filter(has).map((k) => (
            <Line
              key={k} dataKey={k} className={`c-${k}`} type="monotone" strokeWidth={2} strokeDasharray="6 5"
              connectNulls isAnimationActive={false} dot={single ? { r: 4, strokeWidth: 2 } : false} activeDot={{ r: 4.5, strokeWidth: 2 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </figure>
  )
}

function ChartTip({ active, payload, label, series, dec }: TooltipProps<number, string> & { series: Series[]; dec: number }) {
  if (!active || !payload?.length) return null
  const t = typeof label === 'number' ? label : Number(label)
  return (
    <div className="tip glass strong" role="status">
      <div className="tip-date">{Number.isFinite(t) ? `End of ${dateLong(t - DAY)}` : ''}</div>
      {series.map((s) => {
        const p = payload.find((x) => x.dataKey === s.key)
        if (!p || typeof p.value !== 'number') return null
        return (
          <div key={s.key} className="tip-row">
            <i className={`key ${s.key === 'paper' ? '' : s.key}`} aria-hidden="true" />
            <span>{s.name}</span>
            <strong>{fmt(p.value, Math.max(dec, 2))}</strong>
          </div>
        )
      })}
    </div>
  )
}
