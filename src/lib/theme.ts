import { useSyncExternalStore } from 'react'

/**
 * One shared theme for the whole page. The `dark` class on <html> is the single source of truth,
 * and every toggle subscribes to it, so two buttons on one page (menu bar and footer) never disagree.
 */
const listeners = new Set<() => void>()
const isDark = () => document.documentElement.classList.contains('dark')

function setDark(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  try {
    localStorage.setItem('nabd-theme', dark ? 'dark' : 'light')
  } catch {
    /* storage unavailable (private mode) */
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

const toggle = () => setDark(!isDark())

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark)
  return { dark, toggle }
}
