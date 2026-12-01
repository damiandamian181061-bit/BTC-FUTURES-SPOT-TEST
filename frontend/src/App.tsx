import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { HeartPulse, Info, LayoutGrid, MoonStar, RefreshCw, TrendingUp, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useDashboard, type Source } from './api'
import { useTheme } from './theme'
import { hhmm, utc } from './format'
import { killTally, regimeOf } from './derive'
import type { Dashboard } from './types'
import { useLens } from './components/Lens'
import { Pill, useThumb } from './components/ui'
import { Overview } from './views/Overview'
import { StrategyB } from './views/StrategyB'
import { StrategyA } from './views/StrategyA'
import { Health } from './views/Health'
import { AboutSheet } from './views/AboutSheet'

type View = 'overview' | 'b' | 'a' | 'health'
const VIEWS: { id: View; label: string; tab: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', tab: 'Overview', icon: LayoutGrid },
  { id: 'b', label: 'Strategy B', tab: 'Strategy B', icon: TrendingUp },
  { id: 'a', label: 'Strategy A', tab: 'Strategy A', icon: MoonStar },
  { id: 'health', label: 'Health', tab: 'Health', icon: HeartPulse },
]
// old single-page anchors keep working
const LEGACY: Record<string, View> = { signal: 'overview', combined: 'overview', b: 'b', a: 'a', kill: 'health', ops: 'health' }
const parse = (hash: string): View => {
  const h = hash.replace(/^#\/?/, '')
  return VIEWS.some((v) => v.id === h) ? (h as View) : LEGACY[h] ?? 'overview'
}

function useRoute() {
  const [view, setView] = useState<View>(() => parse(window.location.hash))
  useEffect(() => {
    const onHash = () => {
      const next = parse(window.location.hash)
      const go = () => {
        flushSync(() => setView(next))
        window.scrollTo(0, 0)
      }
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(go)
      else go()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return view
}

/** Ticks for countdowns. */
function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return now
}

function useScrolled(px = 24) {
  const [s, setS] = useState(false)
  useEffect(() => {
    const on = () => setS(window.scrollY > px)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [px])
  return s
}

export default function App() {
  const { data, source, error, loading, fetchedAt, refresh } = useDashboard(60_000)
  const [theme, setTheme, dark] = useTheme()
  const view = useRoute()
  const now = useNow()
  const scrolled = useScrolled()
  const [about, setAbout] = useState(false)
  const regime = regimeOf(data?.signal)

  useEffect(() => {
    document.documentElement.dataset.regime = regime
    // let the status bar follow the sky once the colour transition has settled
    const id = window.setTimeout(() => {
      const c = getComputedStyle(document.documentElement).getPropertyValue('--sky-base').trim()
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', c))
    }, 1500)
    return () => window.clearTimeout(id)
  }, [regime, dark])

  const current = VIEWS.find((v) => v.id === view) ?? VIEWS[0]
  const k = data ? killTally(data) : null
  const trailing = (id: View): ReactNode => {
    if (!data) return null
    if (id === 'b' && data.B.holding) return <Pill status={data.B.holding} icon={false} />
    if (id === 'a' && data.signal.a) return <Pill status={data.signal.a} icon={false} />
    if (id === 'health' && k && (k.bad || data.ops.missed)) return <Pill status="bad">{k.bad || data.ops.missed}</Pill>
    return null
  }

  let body: ReactNode
  if (data) {
    body = (
      <>
        {error && (
          <div className="banner warn glass" role="alert">
            <TriangleAlert className="icon" aria-hidden="true" />
            <div className="grow"><strong>Last refresh failed</strong>{error}. Showing the numbers generated {utc(data.generated_utc)}.</div>
          </div>
        )}
        {view === 'overview' && <Overview d={data} now={now} onAbout={() => setAbout(true)} />}
        {view === 'b' && <StrategyB d={data} />}
        {view === 'a' && <StrategyA d={data} now={now} />}
        {view === 'health' && <Health d={data} now={now} />}
      </>
    )
  } else if (error) {
    body = (
      <div className="module glass empty-state" role="alert">
        <TriangleAlert className="icon" aria-hidden="true" />
        <h2>No dashboard data yet</h2>
        <p>Neither the API nor the dashboard file answered: {error}.</p>
        <p>Start the backend with <code>docker compose up</code> or <code>btc-bot api</code>, or write the file with <code>btc-bot dashboard</code>.</p>
        <button type="button" className="btn" style={{ marginTop: 14 }} onClick={() => void refresh()} disabled={loading}>
          <RefreshCw className="icon" aria-hidden="true" />{loading ? 'Trying again' : 'Try again'}
        </button>
      </div>
    )
  } else {
    body = <Skeleton title={current.label} />
  }

  return (
    <div className="app">
      <div className="sky" aria-hidden="true" />
      <Sidebar view={view} data={data} trailing={trailing} source={source} fetchedAt={fetchedAt} loading={loading} refresh={refresh} onAbout={() => setAbout(true)} />
      <TopBar title={current.label} scrolled={scrolled} loading={loading} refresh={refresh} onAbout={() => setAbout(true)} />
      <main className="content" aria-busy={loading && !data}>{body}</main>
      <TabBar view={view} alert={!!(k && (k.bad || data?.ops.missed))} />
      <AboutSheet open={about} onClose={() => setAbout(false)} d={data} theme={theme} setTheme={setTheme} source={source} fetchedAt={fetchedAt} loading={loading} refresh={() => void refresh()} />
    </div>
  )
}

function StatusLine({ source, fetchedAt, data }: { source: Source | null; fetchedAt: Date | null; data: Dashboard | null }) {
  if (!fetchedAt) return <span className="status-line"><span className="live-dot err" aria-hidden="true" />Connecting…</span>
  return (
    <span className="status-line" title={source === 'api' ? 'Numbers computed live by the API' : 'API not reachable: showing the dashboard.json written by the 23:10 UTC run'}>
      <span className={`live-dot${source === 'file' ? ' file' : ''}`} aria-hidden="true" />
      {source === 'api' ? 'Live' : 'From file'} · {hhmm(fetchedAt)} UTC{data?.dry_run ? ' · dry run' : ''}
    </span>
  )
}

function Sidebar({ view, data, trailing, source, fetchedAt, loading, refresh, onAbout }: {
  view: View; data: Dashboard | null; trailing: (id: View) => ReactNode; source: Source | null; fetchedAt: Date | null
  loading: boolean; refresh: () => Promise<void>; onAbout: () => void
}) {
  const active = VIEWS.findIndex((v) => v.id === view)
  const { ref, y } = useThumb(VIEWS.length, active)
  return (
    <aside className="sidebar glass" aria-label="App">
      <div className="side-brand">
        <img src="./icon.svg" alt="" width="38" height="38" />
        <div><strong>BTC paper trading</strong><span>Paper money only</span></div>
      </div>
      <nav className="side-nav" aria-label="Sections" ref={ref}>
        <span className="side-thumb" aria-hidden="true" style={{ transform: `translateY(${y}px)` }} />
        {VIEWS.map((v) => (
          <a key={v.id} href={`#/${v.id}`} aria-current={view === v.id ? 'page' : undefined}>
            <v.icon className="icon" aria-hidden="true" />{v.label}<span className="trail">{trailing(v.id)}</span>
          </a>
        ))}
      </nav>
      <div className="side-foot">
        <div className="row">
          <StatusLine source={source} fetchedAt={fetchedAt} data={data} />
          <button type="button" className={`icon-btn${loading ? ' spin' : ''}`} style={{ width: 34, height: 34, fontSize: 17 }} onClick={() => void refresh()} disabled={loading} aria-label={loading ? 'Refreshing' : 'Refresh now'}>
            <RefreshCw className="icon" />
          </button>
        </div>
        <button type="button" className="btn plain" onClick={onAbout}><Info className="icon" aria-hidden="true" />About &amp; settings</button>
      </div>
    </aside>
  )
}

function TopBar({ title, scrolled, loading, refresh, onAbout }: { title: string; scrolled: boolean; loading: boolean; refresh: () => Promise<void>; onAbout: () => void }) {
  const bar = useRef<HTMLDivElement>(null)
  const lens = useLens(bar, { radius: 22, band: 16, scale: 26 })
  return (
    <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
      <div ref={bar} className={`bar-bg glass strong${lens.lensed ? ' lensed' : ''}`} style={lens.style} aria-hidden="true">{lens.filter}</div>
      <span className="mini-title" aria-hidden={!scrolled}>{title}</span>
      <span className="spacer" />
      <button type="button" className={`icon-btn glass${loading ? ' spin' : ''}`} onClick={() => void refresh()} disabled={loading} aria-label={loading ? 'Refreshing' : 'Refresh now'}>
        <RefreshCw className="icon" />
      </button>
      <button type="button" className="icon-btn glass" onClick={onAbout} aria-label="About and settings"><Info className="icon" /></button>
    </header>
  )
}

function TabBar({ view, alert }: { view: View; alert: boolean }) {
  const bar = useRef<HTMLElement>(null)
  const lens = useLens(bar)
  const idx = Math.max(0, VIEWS.findIndex((v) => v.id === view))
  return (
    <nav ref={bar} className={`tabbar glass strong${lens.lensed ? ' lensed' : ''}`} style={lens.style} aria-label="Sections">
      {lens.filter}
      <span className="tab-thumb" aria-hidden="true" style={{ transform: `translateX(${idx * 100}%)` }} />
      {VIEWS.map((v) => (
        <a key={v.id} href={`#/${v.id}`} aria-current={view === v.id ? 'page' : undefined}>
          <v.icon className="icon" aria-hidden="true" />
          {v.tab}
          {v.id === 'health' && alert && <span className="dot" aria-label="needs attention" />}
        </a>
      ))}
    </nav>
  )
}

function Skeleton({ title }: { title: string }) {
  return (
    <>
      <div className="page-head"><div><h1>{title}</h1><div className="sub"><span className="skel" style={{ width: 220, height: 14, display: 'inline-block' }} /></div></div></div>
      <div className="grid" aria-hidden="true">
        <div className="hero span-7"><div className="skel" style={{ width: '62%', height: 96 }} /><div className="skel" style={{ width: '48%', height: 16, marginTop: 16 }} /></div>
        <div className="module glass span-5"><div className="skel" style={{ height: 180 }} /></div>
        <div className="module glass span-12"><div className="skel" style={{ height: 280 }} /></div>
      </div>
    </>
  )
}
