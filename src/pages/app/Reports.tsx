import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { DownloadSimple } from '@phosphor-icons/react'
import { Blood, Button, Card, EmptyState, Input, Segmented, Td, Th } from '@/components/ui'
import { CountUp, EASE } from '@/components/motion'
import { download, ApiError, useApi } from '@/lib/api'
import type { ReportSummary } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000))
const shortDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

type Preset = '7' | '30' | '90' | 'custom'

/** Daily bars: requests posted and units collected, side by side. Plain divs, no chart library. */
function DailyChart({ daily }: { daily: ReportSummary['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => Math.max(d.requests, d.unitsCollected)))
  const label = Math.max(1, Math.ceil(daily.length / 8))
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-[13px] text-ink-2">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand" /> Requests posted</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-ok" /> Units collected</span>
      </div>
      <div className="relative flex h-52 items-end gap-[3px] border-b border-line" role="img" aria-label="Requests and units collected per day">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${f * 100}%` }}>
            <span className="absolute -top-2 right-0 bg-surface pl-1 text-[10px] tabular-nums text-ink-3">{Math.round(max * f)}</span>
          </div>
        ))}
        {daily.map((d, i) => (
          <div key={d.date} className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-px">
            <motion.div className="w-full max-w-3 rounded-t-sm bg-brand" initial={{ height: 0 }} animate={{ height: `${(d.requests / max) * 100}%` }} transition={{ duration: 0.6, delay: i * 0.008, ease: EASE }} />
            <motion.div className="w-full max-w-3 rounded-t-sm bg-ok" initial={{ height: 0 }} animate={{ height: `${(d.unitsCollected / max) * 100}%` }} transition={{ duration: 0.6, delay: i * 0.008 + 0.05, ease: EASE }} />
            <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs text-bg shadow-lift group-hover:block">
              <b>{shortDate(d.date)}</b>: {d.requests} requests, {d.unitsCollected} units
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-[3px]">
        {daily.map((d, i) => (
          <div key={d.date} className="min-w-0 flex-1 text-center text-[10px] text-ink-3">{i % label === 0 ? shortDate(d.date) : ''}</div>
        ))}
      </div>
    </div>
  )
}

export default function Reports() {
  const toast = useToast()
  const [preset, setPreset] = useState<Preset>('30')
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(iso(new Date()))
  const [busy, setBusy] = useState(false)

  const range = useMemo(() => {
    if (preset !== 'custom') return { from: daysAgo(Number(preset) - 1), to: iso(new Date()) }
    return { from, to }
  }, [preset, from, to])
  const invalid = range.from > range.to ? 'The start date is after the end date.' : ''
  const qs = `from=${range.from}&to=${range.to}`
  const { data, error, loading } = useApi<ReportSummary>(invalid ? null : `/reports/summary?${qs}`)

  async function csv() {
    setBusy(true)
    try {
      await download(`/reports/export.csv?${qs}`, `nabd-requests-${range.from}-to-${range.to}.csv`)
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not download', true)
    } finally {
      setBusy(false)
    }
  }

  const d = data
  const cards = d && [
    { l: 'Requests', v: d.requests.total, sub: `${d.requests.fulfilled} fulfilled, ${d.requests.open} open, ${d.requests.expired} expired` },
    { l: 'Units collected', v: d.units.collected, sub: `of ${d.units.requested} requested` },
    { l: 'Response rate', v: d.responseRate, suffix: '%', sub: `${d.donors.replied} of ${d.donors.notified} donors replied` },
    { l: 'Said yes', v: d.confirmRate, suffix: '%', sub: `${d.donors.canDonate} donors could donate` },
    { l: 'Average first reply', v: d.avgFirstReplyMin, suffix: ' min', sub: 'from message to answer' },
  ]
  const maxType = Math.max(1, ...(d?.byBloodType.map((b) => b.unitsRequested) ?? []))

  return (
    <>
      <PageHeader title="Reports" sub={d ? `${shortDate(d.from)} to ${shortDate(d.to)} (UTC)` : 'Requests, units and donor replies'}>
        <Button variant="ghost" size="sm" onClick={csv} disabled={busy || !!invalid}>
          <DownloadSimple weight="bold" className="size-4" /> {busy ? 'Preparing...' : 'Download CSV'}
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-6 p-4 sm:p-9">
        <div className="flex flex-wrap items-end gap-3">
          <Segmented
            label="Date range"
            value={preset}
            onChange={setPreset}
            className="w-full sm:w-auto"
            options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'custom', label: 'Custom' }]}
          />
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" aria-label="From" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-10 w-auto" />
              <span className="text-sm text-ink-3">to</span>
              <Input type="date" aria-label="To" value={to} min={from} max={iso(new Date())} onChange={(e) => setTo(e.target.value)} className="h-10 w-auto" />
            </div>
          )}
        </div>
        {(invalid || (error && !loading)) && <p role="alert" className="text-sm font-medium text-brand-dark">{invalid || error?.message}</p>}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {cards
            ? cards.map((c, i) => (
                <motion.div key={c.l} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.45, ease: EASE }} className={i === 4 ? 'col-span-2 lg:col-span-1' : ''}>
                  <Card className="h-full p-5">
                    <div className="text-[13px] text-ink-3">{c.l}</div>
                    <div className="mb-1 mt-1.5 text-3xl font-extrabold tracking-tight tabular-nums">
                      {c.v == null ? <span className="text-ink-3">n/a</span> : <><CountUp key={`${qs}${c.v}`} to={c.v} duration={0.8} />{c.suffix}</>}
                    </div>
                    <div className="text-[13px] text-ink-2">{c.sub}</div>
                  </Card>
                </motion.div>
              ))
            : [0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-[120px] rounded-card" />)}
        </div>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-5 font-bold">Per day</h2>
          {d ? d.requests.total || d.units.collected ? <DailyChart daily={d.daily} /> : <EmptyState title="Nothing in this period" body="No requests were posted between these dates. Try a longer range." /> : <div className="skeleton h-60" />}
        </Card>

        <Card className="overflow-hidden">
          <h2 className="px-5 pb-3 pt-5 font-bold sm:px-6">Per blood type</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr><Th>Type</Th><Th>Requests</Th><Th className="w-1/2">Units requested and collected</Th><Th>Collected</Th></tr>
              </thead>
              <tbody>
                {d?.byBloodType.filter((b) => b.requests).map((b) => (
                  <tr key={b.bloodType}>
                    <Td><Blood type={b.bloodType} size="sm" /></Td>
                    <Td className="tabular-nums">{b.requests}</Td>
                    <Td>
                      <div className="relative h-2.5 rounded-full bg-surface-2" title={`${b.unitsCollected} of ${b.unitsRequested} units`}>
                        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-brand/25" initial={{ width: 0 }} animate={{ width: `${(b.unitsRequested / maxType) * 100}%` }} transition={{ duration: 0.7, ease: EASE }} />
                        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${(b.unitsCollected / maxType) * 100}%` }} transition={{ duration: 0.7, delay: 0.1, ease: EASE }} />
                      </div>
                    </Td>
                    <Td className="tabular-nums">{b.unitsCollected} / {b.unitsRequested}</Td>
                  </tr>
                ))}
                {d && !d.byBloodType.some((b) => b.requests) && (
                  <tr><Td colSpan={4} className="py-8 text-center text-ink-3">No requests in this period</Td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  )
}
