import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LockSimple, MapPin, PencilSimple, Phone, WhatsappLogo } from '@phosphor-icons/react'
import { Blood, Button, Card, EmptyState, Field, Input, Pill, Select, Td, Th } from '@/components/ui'
import { CountUp } from '@/components/motion'
import { api, ApiError, useApi } from '@/lib/api'
import { BLOOD_TYPES, fmtType } from '@/lib/blood'
import { eligibleLabel, fmtDate, timeAgo, urgencyLabel } from '@/lib/format'
import type { DonorDetail as Detail } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'

const statusTone = { active: 'green', paused: 'grey', opted_out: 'red' } as const
const statusLabel = { active: 'Active', paused: 'Paused', opted_out: 'Opted out' } as const

const replyPill: Record<string, { tone: 'green' | 'blue' | 'amber' | 'grey' | 'red'; label: string }> = {
  sent: { tone: 'grey', label: 'No reply' },
  confirmed: { tone: 'amber', label: 'Said yes' },
  enroute: { tone: 'blue', label: 'On the way' },
  donated: { tone: 'green', label: 'Donated' },
  later: { tone: 'grey', label: 'Later' },
  declined: { tone: 'grey', label: 'Not this time' },
  paused: { tone: 'grey', label: 'Paused' },
}

const today = () => new Date().toISOString().slice(0, 10)

/** Only for donors who confirmed one of your requests: the blood bank saw them in person. */
function EditForm({ d, onDone }: { d: Detail; onDone: (next?: Detail) => void }) {
  const toast = useToast()
  const [type, setType] = useState(d.bloodType)
  const [last, setLast] = useState(d.lastDonation ?? '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    const body: Record<string, string> = {}
    if (type !== d.bloodType) body.bloodType = type
    if (last && last !== d.lastDonation) body.lastDonation = last
    if (!Object.keys(body).length) return onDone()
    setBusy(true)
    setErr('')
    try {
      const next = await api<Detail>(`/donors/${d.id}`, { method: 'PATCH', body })
      toast('Donor record updated')
      onDone(next)
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <Field label="Blood type (as typed in your lab)" htmlFor="dd-type">
        <Select id="dd-type" value={type} onChange={(e) => setType(e.target.value)}>
          {BLOOD_TYPES.map((t) => <option key={t} value={t}>{fmtType(t)}</option>)}
        </Select>
      </Field>
      <Field label="Last donation" htmlFor="dd-last" hint="Includes donations made outside Nabd.">
        <Input id="dd-last" type="date" value={last} max={today()} onChange={(e) => setLast(e.target.value)} />
      </Field>
      {err && <p role="alert" className="text-[13px] font-medium text-brand-dark">{err}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>{busy ? 'Saving...' : 'Save'}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => onDone()}>Cancel</Button>
      </div>
    </form>
  )
}

export default function DonorDetail() {
  const { id } = useParams()
  const { data, error, reload } = useApi<Detail>(`/donors/${id}`)
  const [override, setOverride] = useState<Detail | null>(null)
  const [editing, setEditing] = useState(false)
  const d = override && data && override.id === data.id ? override : data

  if (error && !d) {
    return (
      <>
        <PageHeader title="Donor" />
        <div className="p-4 sm:p-9"><Card><EmptyState title={error.status === 404 ? 'Donor not found' : 'Could not load this donor'} body={error.message} action={<Link to="/app/donors" className="text-sm font-semibold text-brand-dark hover:underline">Back to donors</Link>} /></Card></div>
      </>
    )
  }
  if (!d) {
    return (
      <>
        <PageHeader title={<span className="skeleton inline-block h-6 w-48" />} />
        <div className="grid gap-6 p-4 sm:p-9 lg:grid-cols-[340px_1fr]"><div className="skeleton h-96 rounded-card" /><div className="skeleton h-96 rounded-card" /></div>
      </>
    )
  }

  const rate = d.responses.total ? Math.round((d.responses.yes / d.responses.total) * 100) : null
  const waLink = d.contactRevealed ? `https://wa.me/${d.phone.replace(/\D/g, '')}` : null

  return (
    <>
      <PageHeader
        crumb={<div className="text-[13px] text-ink-3"><Link to="/app/donors" className="hover:text-ink">Donors</Link> / </div>}
        title={<>{d.name} <Pill tone={statusTone[d.status]}>{statusLabel[d.status]}</Pill></>}
        sub={`Joined ${fmtDate(d.joinedAt)}`}
      />

      <div className="grid items-start gap-6 p-4 sm:p-9 lg:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-5">
          <Card className="border-none bg-brand p-6 text-white">
            <div className="flex items-center gap-4">
              <Blood type={d.bloodType} size="lg" className="bg-white/20" />
              <div className="min-w-0">
                <div className="truncate text-xl font-extrabold">{d.name}</div>
                <div className="mt-1 flex items-center gap-1 text-sm text-white/85"><MapPin className="size-4" /> {d.city}</div>
              </div>
            </div>
            <div className="my-5 h-px bg-white/20" />
            <div className="grid grid-cols-3 gap-3">
              {[['Asked', d.responses.total], ['Said yes', d.responses.yes], ['Donated', d.responses.donated]].map(([l, n]) => (
                <div key={l}>
                  <div className="text-2xl font-extrabold tabular-nums"><CountUp to={n as number} duration={0.9} /></div>
                  <div className="text-[13px] text-white/85">{l}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="divide-y divide-line">
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <div>
                <div className="text-[13px] text-ink-3">Contact</div>
                <div className="font-semibold tabular-nums">{d.phone}</div>
              </div>
              {waLink ? (
                <div className="flex gap-1.5">
                  <a href={`tel:${d.phone.replace(/\s/g, '')}`} aria-label="Call" className="flex size-9 items-center justify-center rounded-control border border-line hover:bg-surface-2"><Phone className="size-4" /></a>
                  <a href={waLink} target="_blank" rel="noreferrer" aria-label="Open in WhatsApp" className="flex size-9 items-center justify-center rounded-control bg-wa text-white hover:opacity-90"><WhatsappLogo weight="fill" className="size-4" /></a>
                </div>
              ) : (
                <LockSimple className="size-5 text-ink-3" aria-label="Hidden" />
              )}
            </div>
            <div className="flex items-center justify-between px-5 py-4">
              <div>
                <div className="text-[13px] text-ink-3">Next eligible</div>
                <div className="font-semibold">{d.lastDonation ? `Last gave ${fmtDate(d.lastDonation)}` : 'No donation recorded'}</div>
              </div>
              <Pill tone={d.eligibleInDays === 0 ? 'green' : 'amber'}>{eligibleLabel(d.eligibleInDays)}</Pill>
            </div>
            <div className="flex items-center justify-between px-5 py-4">
              <div className="text-[13px] text-ink-3">Reply rate to your requests</div>
              <div className="font-semibold tabular-nums">{rate === null ? 'Not asked yet' : `${rate}%`}</div>
            </div>
            {d.pausedUntil && (
              <div className="px-5 py-4 text-sm text-ink-2">Paused alerts until {fmtDate(d.pausedUntil)}</div>
            )}
          </Card>

          <Card className="p-5">
            {d.contactRevealed ? (
              editing ? (
                <EditForm d={d} onDone={(next) => { setEditing(false); if (next) { setOverride(next); reload() } }} />
              ) : (
                <>
                  <div className="text-[13px] text-ink-3">Health answers from sign-up</div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                    <div><dt className="text-ink-3">Age</dt><dd className="font-semibold">{d.details?.age}</dd></div>
                    <div><dt className="text-ink-3">Smoker</dt><dd className="font-semibold">{d.details?.smoker ? 'Yes' : 'No'}</dd></div>
                    <div><dt className="text-ink-3">Gave before</dt><dd className="font-semibold">{d.details?.donatedBefore ? 'Yes' : 'No'}</dd></div>
                  </dl>
                  <Button size="sm" variant="ghost" className="mt-4" onClick={() => setEditing(true)}><PencilSimple className="size-4" /> Update blood type or last donation</Button>
                </>
              )
            ) : (
              <p className="flex gap-2 text-sm text-ink-2"><LockSimple className="mt-0.5 size-4 shrink-0 text-ink-3" /> Full name, number and health answers appear once this donor says yes to one of your requests.</p>
            )}
          </Card>
        </div>

        <Card className="overflow-hidden">
          <h2 className="px-5 pb-3 pt-5 font-bold sm:px-6">History with your hospital</h2>
          {d.history.length === 0 ? (
            <EmptyState title="No requests yet" body="This donor has not been sent any of your requests." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr><Th>Request</Th><Th>Urgency</Th><Th>Sent</Th><Th>Reply</Th><Th /></tr></thead>
                <tbody>
                  {d.history.map((h) => {
                    const p = replyPill[h.status] ?? { tone: 'grey' as const, label: h.status }
                    return (
                      <tr key={h.id}>
                        <Td><div className="flex items-center gap-2.5"><Blood type={h.bloodType} size="sm" /> {h.component}</div></Td>
                        <Td>{urgencyLabel[h.urgency] ?? h.urgency}</Td>
                        <Td className="text-ink-2">{timeAgo(h.sentAt)}</Td>
                        <Td><Pill tone={p.tone}>{p.label}</Pill>{h.eta && <span className="ml-2 text-[13px] text-ink-3">{h.eta}</span>}</Td>
                        <Td><Link to={`/app/requests/${h.requestId}`} className="text-sm font-semibold text-brand-dark hover:underline">Open</Link></Td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
