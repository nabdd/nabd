import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import { Button, Card, EmptyState, Field, Input, Select } from '@/components/ui'
import { api, ApiError, setToken, useApi } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { CITIES } from '@/lib/cities'
import { fmtDate } from '@/lib/format'
import type { HospitalSettings } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'

function Section({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-b border-line py-8 first:pt-0 last:border-0 xl:grid-cols-[260px_1fr] xl:gap-10">
      <div>
        <h2 className="font-bold">{title}</h2>
        <p className="mt-1 text-sm text-ink-3">{sub}</p>
      </div>
      {children}
    </div>
  )
}

function HospitalForm({ data, onSaved }: { data: HospitalSettings; onSaved: (h: HospitalSettings) => void }) {
  const toast = useToast()
  const [f, setF] = useState({
    name: data.name,
    city: data.city,
    phone: data.phone ?? '',
    address: data.address ?? '',
    defaultRadiusKm: String(data.defaultRadiusKm),
    defaultMinDays: String(data.defaultMinDays),
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const dirty =
    f.name !== data.name || f.city !== data.city || f.phone !== (data.phone ?? '') || f.address !== (data.address ?? '') ||
    f.defaultRadiusKm !== String(data.defaultRadiusKm) || f.defaultMinDays !== String(data.defaultMinDays)

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!f.name.trim()) return setErrors({ name: 'Enter the hospital name.' })
    setBusy(true)
    setErrors({})
    try {
      const h = await api<HospitalSettings>('/hospital', {
        method: 'PATCH',
        body: { name: f.name.trim(), city: f.city, phone: f.phone.trim(), address: f.address.trim(), defaultRadiusKm: Number(f.defaultRadiusKm), defaultMinDays: Number(f.defaultMinDays) },
      })
      onSaved(h)
      toast('Hospital details saved')
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fields)
      toast(err instanceof ApiError ? err.message : 'Could not save', true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Hospital name" htmlFor="h-name" error={errors.name} className="sm:col-span-2">
        <Input id="h-name" value={f.name} onChange={set('name')} maxLength={120} aria-invalid={!!errors.name} />
      </Field>
      <Field label="Sign-in email" htmlFor="h-email" hint="Ask the Nabd team to change it.">
        <Input id="h-email" value={data.email} disabled />
      </Field>
      <Field label="City" htmlFor="h-city" hint="Distances to donors are measured from here." error={errors.city}>
        <Select id="h-city" value={f.city} onChange={set('city')}>
          {CITIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Phone" htmlFor="h-phone" error={errors.phone}>
        <Input id="h-phone" value={f.phone} onChange={set('phone')} placeholder="01 350 000" maxLength={30} />
      </Field>
      <Field label="Address" htmlFor="h-address" hint="Shown to donors who confirm." error={errors.address}>
        <Input id="h-address" value={f.address} onChange={set('address')} placeholder="Blood Bank, Ground floor" maxLength={200} />
      </Field>
      <Field label="Default radius" htmlFor="h-radius" hint="Pre-filled on every new request.">
        <Select id="h-radius" value={f.defaultRadiusKm} onChange={set('defaultRadiusKm')}>
          {[5, 10, 20, 30].map((r) => <option key={r} value={r}>{r} km</option>)}
        </Select>
      </Field>
      <Field label="Default time since last donation" htmlFor="h-days">
        <Select id="h-days" value={f.defaultMinDays} onChange={set('defaultMinDays')}>
          <option value="56">56 days (whole blood)</option>
          <option value="30">30 days</option>
        </Select>
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={busy || !dirty}>{busy ? 'Saving...' : 'Save changes'}</Button>
        <span className="text-[13px] text-ink-3">Account created {fmtDate(data.createdAt)}</span>
      </div>
    </form>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<{ cur?: string; next?: string; again?: string }>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const err: typeof errors = {}
    if (!cur) err.cur = 'Enter your current password.'
    if (next.length < 10) err.next = 'Use at least 10 characters.'
    else if (next === cur) err.next = 'Choose a password you have not used here.'
    if (again !== next) err.again = 'The two passwords do not match.'
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    try {
      const r = await api<{ token: string }>('/auth/password', { method: 'PATCH', body: { currentPassword: cur, newPassword: next } })
      // The server signs out every other session; this one carries on with the new token.
      setToken(r.token)
      setCur('')
      setNext('')
      setAgain('')
      toast('Password changed. Other devices were signed out.')
    } catch (e) {
      if (e instanceof ApiError && e.status === 400 && /is wrong/i.test(e.message)) setErrors({ cur: e.message })
      else toast(e instanceof ApiError ? e.message : 'Could not change the password', true)
    } finally {
      setBusy(false)
    }
  }

  const type = show ? 'text' : 'password'
  return (
    <form onSubmit={submit} noValidate className="grid max-w-md gap-5">
      <Field label="Current password" htmlFor="pw-cur" error={errors.cur}>
        <div className="relative">
          <Input id="pw-cur" type={type} autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} aria-invalid={!!errors.cur} className="pr-12" />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide passwords' : 'Show passwords'} className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink">
            {show ? <EyeSlash className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>
      <Field label="New password" htmlFor="pw-new" error={errors.next} hint="At least 10 characters.">
        <Input id="pw-new" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-invalid={!!errors.next} />
      </Field>
      <Field label="Repeat new password" htmlFor="pw-again" error={errors.again}>
        <Input id="pw-again" type={type} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={!!errors.again} />
      </Field>
      <div><Button type="submit" disabled={busy}>{busy ? 'Changing...' : 'Change password'}</Button></div>
    </form>
  )
}

export default function Settings() {
  const { hospital, setHospital } = useAuth()
  const { data, error, reload } = useApi<HospitalSettings>('/hospital')
  const [current, setCurrent] = useState<HospitalSettings | null>(null)
  useEffect(() => {
    if (data) setCurrent(data)
  }, [data])

  return (
    <>
      <PageHeader title="Settings" sub="Your hospital details and sign-in" />
      <div className="p-4 sm:p-9">
        <Card className="p-6 sm:p-8">
          <Section title="Hospital" sub="Used in WhatsApp messages and to find donors near you.">
            {current ? (
              <HospitalForm
                key={current.id + current.name + current.city}
                data={current}
                onSaved={(h) => {
                  setCurrent(h)
                  if (hospital) setHospital({ ...hospital, name: h.name, city: h.city })
                }}
              />
            ) : error ? (
              <EmptyState title="Could not load your details" body={error.message} action={<Button variant="ghost" size="sm" onClick={reload}>Try again</Button>} />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton h-[70px]" />)}</div>
            )}
          </Section>
          <Section title="Password" sub="Changing it signs out every other device using this account.">
            <PasswordForm />
          </Section>
        </Card>
      </div>
    </>
  )
}
