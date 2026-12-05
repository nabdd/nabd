import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { CalendarBlank, MapPin, Plus } from '@phosphor-icons/react'
import { Button, Card, EmptyState, LinkButton, Pill, Segmented } from '@/components/ui'
import { EASE } from '@/components/motion'
import { api, useApi } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type { Drive, DriveStatus } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'
import { DriveForm } from './DriveForm'

export const driveWhen = (d: Pick<Drive, 'startsAt' | 'endsAt'>) => {
  const s = new Date(d.startsAt)
  const e = new Date(d.endsAt)
  const day = s.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const t = (x: Date) => x.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${day}, ${t(s)} to ${t(e)}`
}

export const driveStatus: Record<DriveStatus, { tone: 'green' | 'grey' | 'red'; label: string }> = {
  scheduled: { tone: 'green', label: 'Scheduled' },
  ended: { tone: 'grey', label: 'Ended' },
  cancelled: { tone: 'red', label: 'Cancelled' },
}

function DriveCard({ d, i }: { d: Drive; i: number }) {
  const s = new Date(d.startsAt)
  const fillPct = d.capacity ? Math.min(100, Math.round((d.stats.going / d.capacity) * 100)) : null
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.45, ease: EASE }}>
      <Link to={`/app/drives/${d.id}`} className="block rounded-card transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
        <Card className="flex h-full gap-4 p-5 transition-shadow hover:shadow-soft">
          <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-control bg-brand-soft text-brand-dark">
            <span className="text-[11px] font-bold uppercase">{s.toLocaleDateString('en-GB', { month: 'short' })}</span>
            <span className="text-xl font-extrabold leading-none">{s.getDate()}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="truncate font-bold">{d.title}</div>
              <Pill tone={driveStatus[d.status].tone}>{driveStatus[d.status].label}</Pill>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[13px] text-ink-3"><CalendarBlank className="size-3.5 shrink-0" /> <span className="truncate">{driveWhen(d)}</span></div>
            <div className="flex items-center gap-1 text-[13px] text-ink-3"><MapPin className="size-3.5 shrink-0" /> <span className="truncate">{d.location}, {d.city}</span></div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Pill tone="green">{d.stats.going} coming{d.capacity ? ` of ${d.capacity}` : ''}</Pill>
              <Pill>{d.stats.invited} invited</Pill>
              {d.stats.pending > 0 && <Pill tone="amber">{d.stats.pending} no reply</Pill>}
            </div>
            {fillPct !== null && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-ok" style={{ width: `${fillPct}%` }} />
              </div>
            )}
          </div>
        </Card>
      </Link>
    </motion.div>
  )
}

export default function Drives() {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming')
  const { data, error, reload } = useApi<{ items: Drive[] }>(`/drives?when=${when}`)

  return (
    <>
      <PageHeader title="Blood drives" sub="Collection days at a place and time. Invite nearby donors on WhatsApp.">
        <LinkButton to="/app/drives/new"><Plus weight="bold" className="size-4" /> New drive</LinkButton>
      </PageHeader>
      <div className="flex flex-col gap-5 p-4 sm:p-9">
        <Segmented label="Show" value={when} onChange={setWhen} className="w-full sm:w-[280px]" options={[{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }]} />
        {error && !data ? (
          <Card><EmptyState title="Could not load drives" body={error.message} action={<Button size="sm" variant="ghost" onClick={reload}>Try again</Button>} /></Card>
        ) : !data ? (
          <div className="grid gap-4 lg:grid-cols-2">{[0, 1].map((i) => <div key={i} className="skeleton h-40 rounded-card" />)}</div>
        ) : data.items.length === 0 ? (
          <Card>
            <EmptyState
              title={when === 'upcoming' ? 'No drives planned' : 'No past drives'}
              body={when === 'upcoming' ? 'Plan a collection day and invite donors near it with one WhatsApp message.' : 'Drives that ended or were cancelled show up here.'}
              action={when === 'upcoming' ? <LinkButton to="/app/drives/new" size="sm">Plan a drive</LinkButton> : undefined}
            />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">{data.items.map((d, i) => <DriveCard key={d.id} d={d} i={i} />)}</div>
        )}
      </div>
    </>
  )
}

export function NewDrive() {
  const nav = useNavigate()
  const toast = useToast()
  const { hospital } = useAuth()
  return (
    <>
      <PageHeader title="New blood drive" crumb={<div className="text-[13px] text-ink-3"><Link to="/app/drives" className="hover:text-ink">Blood drives</Link> / </div>} />
      <div className="p-4 sm:p-9">
        <Card className="max-w-3xl p-6 sm:p-8">
          <DriveForm
            defaultCity={hospital?.city ?? 'Beirut'}
            submitLabel="Create drive"
            onCancel={() => nav('/app/drives')}
            onSubmit={async (v) => {
              const d = await api<Drive>('/drives', { method: 'POST', body: { ...v, capacity: v.capacity ?? undefined, notes: v.notes || undefined } })
              toast('Drive created. Now invite donors.')
              nav(`/app/drives/${d.id}`)
            }}
          />
        </Card>
      </div>
    </>
  )
}
