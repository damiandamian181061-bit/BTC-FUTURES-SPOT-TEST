import { useEffect, useState } from 'react'

export type Theme = 'system' | 'light' | 'dark'
const KEY = 'btc-dashboard-theme'

function stored(): Theme {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

/**
 * Light / dark / follow the OS. The choice lives only in this browser (localStorage). The resolved scheme is written to
 * <html data-scheme>, which the CSS reads; index.html sets it before the first paint so dark users see no white flash.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(stored)
  const [dark, setDark] = useState(() => (theme === 'system' ? media().matches : theme === 'dark'))
  useEffect(() => {
    const mq = media()
    const apply = () => {
      const isDark = theme === 'system' ? mq.matches : theme === 'dark'
      document.documentElement.dataset.scheme = isDark ? 'dark' : 'light'
      setDark(isDark)
    }
    apply()
    mq.addEventListener('change', apply)
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      /* private window or blocked storage: the page still works */
    }
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  return [theme, setTheme, dark] as const
}
