import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CalendarBlank, MapPin, PaperPlaneTilt, PencilSimple, WhatsappLogo, X } from '@phosphor-icons/react'
import { Avatar, Blood, Button, Card, EmptyState, Field, Pill, Select } from '@/components/ui'
import { CountUp } from '@/components/motion'
import { api, ApiError, useApi } from '@/lib/api'
import { BLOOD_TYPES, fmtType } from '@/lib/blood'
import { cn } from '@/lib/cn'
import { timeAgo } from '@/lib/format'
import type { DriveDetail as Detail } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'
import { DriveForm } from './DriveForm'
import { driveStatus, driveWhen } from './Drives'

/** Pick radius and blood types, see how many donors that reaches (dry run), then send. */
function InvitePanel({ id, onSent }: { id: number; onSent: () => void }) {
  const toast = useToast()
  const [radius, setRadius] = useState('10')
  const [types, setTypes] = useState<string[]>([])
  const [count, setCount] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const ctl = new AbortController()
    setCount(null)
    setNote('')
    api<{ wouldInvite: number }>(`/drives/${id}/invite`, { method: 'POST', signal: ctl.signal, body: { radiusKm: Number(radius), bloodTypes: types.length ? types : undefined, dryRun: true } })
      .then((r) => setCount(r.wouldInvite))
      .catch((e) => {
        if ((e as Error).name === 'AbortError') return
        // The server answers 400 when nobody is left to invite.
        setCount(0)
        setNote(e instanceof ApiError ? e.message : '')
      })
    return () => ctl.abort()
  }, [id, radius, types, tick])

  async function send() {
    setBusy(true)
    try {
      const r = await api<{ invited: number; failed: number }>(`/drives/${id}/invite`, { method: 'POST', body: { radiusKm: Number(radius), bloodTypes: types.length ? types : undefined } })
      toast(`${r.invited} donors invited on WhatsApp${r.failed ? `, ${r.failed} failed` : ''}`, r.failed > 0 && r.invited === 0)
      onSent()
      setTick((t) => t + 1)
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not send', true)
    } finally {
      setBusy(false)
    }
  }

  const toggle = (t: string) => setTypes((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-bold"><WhatsappLogo weight="fill" className="size-5 text-wa" /> Invite donors</h2>
      <p className="mt-1 text-sm text-ink-3">Active donors near the drive who are eligible on the day. Each donor is invited once per drive.</p>
      <div className="mt-5 flex flex-col gap-5">
        <Field label="Distance from the drive's city" htmlFor="inv-radius">
          <Select id="inv-radius" value={radius} onChange={(e) => setRadius(e.target.value)}>
            {[5, 10, 20, 30].map((r) => <option key={r} value={r}>Within {r} km</option>)}
          </Select>
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold text-ink-2">Blood types</span>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Blood types">
            {BLOOD_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={types.includes(t)}
                onClick={() => toggle(t)}
                className={cn('h-10 rounded-control border text-sm font-bold transition-colors', types.includes(t) ? 'border-brand bg-brand text-white' : 'border-line text-ink-2 hover:bg-surface-2')}
              >
                {fmtType(t)}
              </button>
            ))}
          </div>
          <span className="text-[13px] text-ink-3">{types.length ? `${types.length} selected` : 'None selected means every type.'}</span>
        </div>
        <div className="rounded-control bg-surface-2 p-4">
          <div className="text-3xl font-extrabold tabular-nums">{count === null ? <span className="skeleton inline-block h-8 w-12 align-middle" /> : <CountUp key={`${count}${radius}${types.join()}`} to={count} duration={0.6} />}</div>
          <div className="text-sm text-ink-2">{note || (count === 0 ? 'Everyone matching these settings was already invited' : count === 1 ? 'donor will get the invitation' : 'donors will get the invitation')}</div>
        </div>
        <Button variant="wa" disabled={busy || !count} onClick={send}>
          <PaperPlaneTilt weight="fill" className="size-4" /> {busy ? 'Sending...' : count ? `Send ${count} invitations` : 'Send invitations'}
        </Button>
      </div>
    </Card>
  )
}

export default function DriveDetail() {
  const { id } = useParams()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  // Replies arrive on WhatsApp at any time.
  const { data, error, reload } = useApi<Detail>(`/drives/${id}`, 10_000)

  if (error && !data) {
    return (
      <>
        <PageHeader title="Blood drive" />
        <div className="p-4 sm:p-9"><Card><EmptyState title={error.status === 404 ? 'Drive not found' : 'Could not load this drive'} body={error.message} action={<Link to="/app/drives" className="text-sm font-semibold text-brand-dark hover:underline">Back to drives</Link>} /></Card></div>
      </>
    )
  }
  if (!data) {
    return (
      <>
        <PageHeader title={<span className="skeleton inline-block h-6 w-64" />} />
        <div className="grid gap-4 p-4 sm:p-9 lg:grid-cols-[1fr_380px]"><div className="skeleton h-80 rounded-card" /><div className="skeleton h-80 rounded-card" /></div>
      </>
    )
  }

  const d = data
  const live = d.status === 'scheduled' && new Date(d.endsAt).getTime() > Date.now()
  const st = driveStatus[d.status]

  async function cancel() {
    if (!window.confirm(`Cancel "${d.title}"? Donors who said they will come are not messaged automatically.`)) return
    setBusy(true)
    try {
      await api(`/drives/${d.id}`, { method: 'DELETE' })
      toast('Drive cancelled')
      reload()
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not cancel', true)
    } finally {
      setBusy(false)
    }
  }

  const stats = [
    { l: 'Coming', v: d.stats.going, tone: 'text-ok' },
    { l: 'Invited', v: d.stats.invited, tone: '' },
    { l: 'No reply yet', v: d.stats.pending, tone: 'text-warn' },
    { l: 'Declined', v: d.stats.declined, tone: 'text-ink-3' },
  ]

  return (
    <>
      <PageHeader
        crumb={<div className="text-[13px] text-ink-3"><Link to="/app/drives" className="hover:text-ink">Blood drives</Link> / </div>}
        title={<>{d.title} <Pill tone={st.tone}>{st.label}</Pill></>}
        sub={<span className="flex flex-wrap gap-x-4"><span className="flex items-center gap-1"><CalendarBlank className="size-3.5" /> {driveWhen(d)}</span><span className="flex items-center gap-1"><MapPin className="size-3.5" /> {d.location}, {d.city}</span></span>}
      >
        {live && !editing && (
          <>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}><PencilSimple className="size-4" /> Edit</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={cancel}><X className="size-4" /> Cancel drive</Button>
          </>
        )}
      </PageHeader>

      <div className="grid items-start gap-6 p-4 sm:p-9 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          {editing ? (
            <Card className="p-6">
              <h2 className="mb-5 font-bold">Edit drive</h2>
              <DriveForm
                initial={d}
                defaultCity={d.city}
                submitLabel="Save changes"
                onCancel={() => setEditing(false)}
                onSubmit={async (v) => {
                  const timesChanged = v.startsAt !== new Date(d.startsAt).toISOString() || v.endsAt !== new Date(d.endsAt).toISOString()
                  await api(`/drives/${d.id}`, {
                    method: 'PATCH',
                    body: { title: v.title, city: v.city, location: v.location, capacity: v.capacity, notes: v.notes, ...(timesChanged ? { startsAt: v.startsAt, endsAt: v.endsAt } : {}) },
                  })
                  toast('Drive updated')
                  setEditing(false)
                  reload()
                }}
              />
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {stats.map((s) => (
                <Card key={s.l} className="p-5">
                  <div className="text-[13px] text-ink-3">{s.l}</div>
                  <div className={cn('mt-1.5 text-3xl font-extrabold tabular-nums', s.tone)}><CountUp key={s.v} to={s.v} duration={0.7} /></div>
                  {s.l === 'Coming' && d.capacity && <div className="text-[13px] text-ink-3">of {d.capacity} places</div>}
                </Card>
              ))}
            </div>
          )}

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 pb-3 pt-5 sm:px-6">
              <h2 className="font-bold">Who is coming</h2>
              {live && <Pill tone="green"><span className="size-1.5 animate-pulse rounded-full bg-ok" /> Live</Pill>}
            </div>
            {d.going.length === 0 ? (
              <EmptyState title="Nobody yet" body={d.stats.invited ? 'Donors who tap "I will come" on WhatsApp show up here.' : 'Invite donors and their answers show up here.'} />
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {d.going.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                    <Avatar name={g.name} />
                    <div className="min-w-0 flex-1 font-semibold">{g.name}</div>
                    <Blood type={g.bloodType} size="sm" />
                    <span className="w-24 text-right text-[13px] text-ink-3">{g.repliedAt ? timeAgo(g.repliedAt) : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {d.notes && <Card className="p-5 text-sm text-ink-2"><b className="text-ink">Notes:</b> {d.notes}</Card>}
        </div>

        {live ? (
          <InvitePanel id={d.id} onSent={reload} />
        ) : (
          <Card className="p-6 text-sm text-ink-2">{d.status === 'cancelled' ? 'This drive was cancelled. Invitations can no longer be sent.' : 'This drive has ended.'}</Card>
        )}
      </div>
    </>
  )
}
