import { useEffect, useId, useState, type RefObject } from 'react'

/**
 * Liquid-glass refraction for the floating bars. Chromium can run an SVG filter as a backdrop-filter, so the content
 * scrolling under the tab bar bends at its rim like a lens. Other browsers keep the plain blur from .glass in CSS.
 * The displacement map is drawn once per size: each pixel inside a band along the rounded edge points back toward the
 * centre, strongest at the rim (a rounded-rectangle distance field).
 */
const blink = typeof navigator !== 'undefined' && !!(navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } })
  .userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))
const reduced = () => window.matchMedia('(prefers-reduced-transparency: reduce)').matches

function lensMap(w: number, h: number, r: number, band: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(w, h)
  const px = img.data
  const hw = w / 2, hh = h / 2, rr = Math.min(r, hw, hh)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - hw, dy = y + 0.5 - hh
      const qx = Math.abs(dx) - (hw - rr), qy = Math.abs(dy) - (hh - rr)
      const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
      const dist = -(out + Math.min(Math.max(qx, qy), 0) - rr) // distance to the rim, positive inside
      let nx = 0, ny = 0
      if (dist > -1 && dist < band) {
        if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l; ny = qy / l } else if (qx > qy) nx = 1; else ny = 1
        nx *= Math.sign(dx) || 1
        ny *= Math.sign(dy) || 1
        const t = 1 - Math.min(Math.max(dist / band, 0), 1)
        const m = t * t * (3 - 2 * t) // smoothstep: strongest at the rim
        nx *= m
        ny *= m
      }
      const i = (y * w + x) * 4
      px[i] = 128 - nx * 127 // sample inward
      px[i + 1] = 128 - ny * 127
      px[i + 2] = 128
      px[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

export function useLens(ref: RefObject<HTMLElement | null>, { radius = 999, band = 22, scale = 34, blur = 2.5, saturate = 1.8 } = {}) {
  const id = `lens${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!blink || !el || reduced()) return
    let last = ''
    const ro = new ResizeObserver(() => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight)
      const key = `${w}x${h}`
      if (!w || !h || key === last) return
      last = key
      const url = lensMap(w, h, radius, band)
      if (url) setMap({ url, w, h })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, radius, band])

  const filter = map ? (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <filter id={id} x="0" y="0" width={map.w} height={map.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} result="map" preserveAspectRatio="none" />
        <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="soft" />
        <feDisplacementMap in="soft" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" result="bent" />
        <feColorMatrix in="bent" type="saturate" values={String(saturate)} />
      </filter>
    </svg>
  ) : null
  return { filter, style: map ? ({ ['--lens' as string]: `url(#${id})` } as React.CSSProperties) : undefined, lensed: !!map }
}
