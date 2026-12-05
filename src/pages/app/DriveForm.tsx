import { useState, type FormEvent } from 'react'
import { Button, Field, Input, Select } from '@/components/ui'
import { ApiError } from '@/lib/api'
import { CITIES } from '@/lib/cities'
import type { Drive } from '@/lib/types'

export interface DriveInput {
  title: string
  city: string
  location: string
  startsAt: string
  endsAt: string
  capacity: number | null
  notes: string
}

const pad = (n: number) => String(n).padStart(2, '0')
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Create and edit form. Times are typed in local time and sent as ISO with the timezone. */
export function DriveForm({ initial, defaultCity, submitLabel, onSubmit, onCancel }: {
  initial?: Drive
  defaultCity: string
  submitLabel: string
  onSubmit: (v: DriveInput) => Promise<void>
  onCancel?: () => void
}) {
  const start = initial ? new Date(initial.startsAt) : new Date(Date.now() + 7 * 86_400_000)
  const end = initial ? new Date(initial.endsAt) : null
  const [f, setF] = useState({
    title: initial?.title ?? '',
    city: initial?.city ?? defaultCity,
    location: initial?.location ?? '',
    date: localDate(start),
    from: initial ? localTime(start) : '09:00',
    to: end ? localTime(end) : '15:00',
    capacity: initial?.capacity ? String(initial.capacity) : '',
    notes: initial?.notes ?? '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (f.title.trim().length < 3) err.title = 'Give the drive a name (3+ characters).'
    if (f.location.trim().length < 3) err.location = 'Where exactly? Donors see this.'
    const s = new Date(`${f.date}T${f.from}`)
    const en = new Date(`${f.date}T${f.to}`)
    // An end time before the start means the drive runs past midnight.
    if (en <= s) en.setDate(en.getDate() + 1)
    if (Number.isNaN(s.getTime()) || Number.isNaN(en.getTime())) err.date = 'Pick a date and times.'
    else if (s.getTime() < Date.now() && !initial) err.date = 'The drive must start in the future.'
    const cap = f.capacity.trim() ? Number(f.capacity) : null
    if (cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > 2000)) err.capacity = 'A whole number from 1 to 2000, or leave empty.'
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    try {
      await onSubmit({ title: f.title.trim(), city: f.city, location: f.location.trim(), startsAt: s.toISOString(), endsAt: en.toISOString(), capacity: cap, notes: f.notes.trim() })
    } catch (e) {
      if (e instanceof ApiError) {
        const fields = { ...e.fields }
        if (/start|end|hours/i.test(e.message) && !Object.keys(fields).some((k) => k in f)) fields.date = e.message
        setErrors(Object.keys(fields).length ? fields : { form: e.message })
      } else setErrors({ form: 'Could not save. Try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 sm:grid-cols-2">
      {errors.form && <p role="alert" className="rounded-control bg-brand-soft px-3.5 py-3 text-sm font-medium text-brand-dark sm:col-span-2">{errors.form}</p>}
      <Field label="Name" htmlFor="d-title" error={errors.title} className="sm:col-span-2">
        <Input id="d-title" value={f.title} onChange={set('title')} placeholder="Winter blood drive" maxLength={80} aria-invalid={!!errors.title} />
      </Field>
      <Field label="City" htmlFor="d-city" hint="Donors are invited by distance from this city.">
        <Select id="d-city" value={f.city} onChange={set('city')}>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Place" htmlFor="d-loc" error={errors.location}>
        <Input id="d-loc" value={f.location} onChange={set('location')} placeholder="AUB West Hall, ground floor" maxLength={160} aria-invalid={!!errors.location} />
      </Field>
      <Field label="Date and time" htmlFor="d-date" error={errors.date ?? errors.startsAt ?? errors.endsAt} hint="At most 24 hours long." className="sm:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <Input id="d-date" type="date" value={f.date} onChange={set('date')} className="w-auto" aria-invalid={!!errors.date} />
          <Input type="time" aria-label="Starts at" value={f.from} onChange={set('from')} className="w-auto" />
          <span className="text-sm text-ink-3">to</span>
          <Input type="time" aria-label="Ends at" value={f.to} onChange={set('to')} className="w-auto" />
        </div>
      </Field>
      <Field label="Capacity" htmlFor="d-cap" error={errors.capacity} hint="Optional. Once full, new yes replies are told it is full.">
        <Input id="d-cap" inputMode="numeric" value={f.capacity} onChange={set('capacity')} placeholder="No limit" aria-invalid={!!errors.capacity} />
      </Field>
      <Field label="Notes" htmlFor="d-notes" error={errors.notes} hint="For your team. Not sent to donors.">
        <Input id="d-notes" value={f.notes} onChange={set('notes')} maxLength={300} />
      </Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy}>{busy ? 'Saving...' : submitLabel}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  )
}
