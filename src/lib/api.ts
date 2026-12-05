import { useCallback, useEffect, useRef, useState } from 'react'

const TOKEN_KEY = 'nabd-token'
export const LOGOUT_EVENT = 'nabd:logout'

/**
 * "Keep me signed in" keeps the session in localStorage (survives closing the browser).
 * Without it the session lives in sessionStorage and ends with the tab.
 */
export const sessionStore = (): Storage | null => {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ? sessionStorage : localStorage
  } catch {
    return null
  }
}

export const getToken = () => sessionStore()?.getItem(TOKEN_KEY) ?? null

/** `keep` picks the storage on sign in. Later calls (a new token after a password change) stay where the session is. */
export const setToken = (t: string | null, keep?: boolean) => {
  try {
    if (!t) {
      localStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(TOKEN_KEY)
      return
    }
    const store = keep === undefined ? sessionStore()! : keep ? localStorage : sessionStorage
    if (keep !== undefined) (keep ? sessionStorage : localStorage).removeItem(TOKEN_KEY)
    store.setItem(TOKEN_KEY, t)
  } catch {
    /* storage unavailable */
  }
}

export class ApiError extends Error {
  /** Per-field messages from server validation, keyed by field name. */
  fields: Record<string, string> = {}
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  /** Public endpoints (donor sign-up, login) do not send or require the token. */
  auth?: boolean
  signal?: AbortSignal
  headers?: Record<string, string>
}

export async function api<T>(path: string, { method = 'GET', body, auth = true, signal, headers }: Options = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(auth && getToken() ? { Authorization: `Bearer ${getToken()}` } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    /* non-JSON error page */
  }
  if (res.ok) return data as T

  if (res.status === 401 && auth) {
    setToken(null)
    window.dispatchEvent(new Event(LOGOUT_EVENT))
  }
  const raw = (data as { message?: string | string[] } | null)?.message
  const messages = Array.isArray(raw) ? raw : raw ? [raw] : []
  const err = new ApiError(messages[0] ?? (res.status === 429 ? 'Too many attempts. Wait a minute and try again.' : 'Something went wrong. Try again.'), res.status)
  // Nest validation messages start with the field name: "age must not be less than 18".
  for (const m of messages) {
    const field = m.split(' ')[0]
    if (!err.fields[field]) err.fields[field] = m
  }
  throw err
}

/** Loads `path` and reloads when it changes. Pass `refreshMs` for live data. `null` skips the request. */
export function useApi<T>(path: string | null, refreshMs?: number) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(path !== null)
  const [tick, setTick] = useState(0)
  const first = useRef(true)

  useEffect(() => {
    if (path === null) return
    const ctl = new AbortController()
    // Only the first load shows a skeleton. Later refreshes swap data in quietly.
    if (first.current || !data) setLoading(true)
    api<T>(path, { signal: ctl.signal })
      .then((d) => {
        setData(d)
        setError(null)
      })
      .catch((e) => {
        if ((e as Error).name !== 'AbortError') setError(e as ApiError)
      })
      .finally(() => {
        if (!ctl.signal.aborted) {
          setLoading(false)
          first.current = false
        }
      })
    return () => ctl.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick])

  useEffect(() => {
    if (!refreshMs || path === null) return
    const id = setInterval(() => setTick((t) => t + 1), refreshMs)
    return () => clearInterval(id)
  }, [refreshMs, path])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, error, loading, reload }
}

/** Downloads a file from a signed-in route (a plain link cannot send the token). */
export async function download(path: string, filename: string) {
  let res: Response
  try {
    res = await fetch(`/api${path}`, { headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {} })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }
  if (!res.ok) {
    if (res.status === 401) {
      setToken(null)
      window.dispatchEvent(new Event(LOGOUT_EVENT))
    }
    throw new ApiError('Could not download the file. Try again.', res.status)
  }
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
