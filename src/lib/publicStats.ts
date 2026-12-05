import { useEffect, useState } from 'react'
import { api } from './api'

export interface PublicStats {
  donors: number
  fulfilled: number
  hospitals: number
  urgentOpen: number
  avgFirstReplyMin: number | null
}

// The landing page asks in two places (hero and numbers strip): fetch once and share.
let cached: Promise<PublicStats> | null = null

/** Live totals for the landing page. `null` while loading, `false` if the API cannot be reached. */
export function usePublicStats() {
  const [data, setData] = useState<PublicStats | null | false>(null)
  useEffect(() => {
    let live = true
    cached ??= api<PublicStats>('/public/stats', { auth: false })
    cached.then(
      (d) => live && setData(d),
      () => {
        cached = null
        if (live) setData(false)
      },
    )
    return () => {
      live = false
    }
  }, [])
  return data
}
