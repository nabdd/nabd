import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Key, Plus, ShieldCheck, SignOut } from '@phosphor-icons/react'
import { Avatar, Button, Card, EmptyState, Field, Input, Logo, Select, Td, Th } from '@/components/ui'
import { ThemeToggle } from '@/components/landing/Nav'
import { api, ApiError } from '@/lib/api'
import { CITIES } from '@/lib/cities'
import { fmtDate } from '@/lib/format'
import type { AdminHospital } from '@/lib/types'

/**
 * Platform admin: creates hospital accounts and resets forgotten passwords.
 * Uses the server's ADMIN_TOKEN instead of a hospital sign-in. The token stays in this tab only.
 */
const KEY = 'nabd-admin-token'
const readKey = () => {
  try {
    return sessionStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

const adminApi = <T,>(token: string, path: string, method: 'GET' | 'POST' = 'GET', body?: unknown) =>
  api<T>(`/admin${path}`, { method, body, auth: false, headers: { 'X-Admin-Token': token } })

function Gate({ onToken }: { onToken: (t: string) => void }) {
  const [t, setT] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!t.trim()) return setErr('Paste the admin token.')
    setBusy(true)
    setErr('')
    try {
      await adminApi(t.trim(), '/hospitals')
      onToken(t.trim())
    } catch (e) {
      // 404 means the token is wrong or ADMIN_TOKEN is not set on the server: both look the same on purpose.
      setErr(e instanceof ApiError && e.status !== 0 ? 'Token not accepted. Check it, and that ADMIN_TOKEN is set on the server.' : e instanceof Error ? e.message : 'Could not check the token')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto mt-16 flex w-full max-w-[420px] flex-col gap-5">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Nabd admin</h1>
        <p className="mt-1.5 text-ink-2">Create hospital accounts and reset passwords. For the Nabd team only.</p>
      </div>
      <Field label="Admin token" htmlFor="adm-token" error={err} hint="The ADMIN_TOKEN value from the server settings. Kept in this tab until you close it.">
        <Input id="adm-token" type="password" autoComplete="off" value={t} onChange={(e) => setT(e.target.value)} aria-invalid={!!err} />
      </Field>
      <Button type="submit" size="lg" block disabled={busy}>{busy ? 'Checking...' : 'Continue'}</Button>
      <Link to="/" className="text-center text-sm font-semibold text-ink-3 hover:text-ink">Back to home</Link>
    </form>
  )
}

function CreateForm({ token, onCreated }: { token: string; onCreated: (h: AdminHospital) => void }) {
  const empty = { name: '', email: '', password: '', city: 'Beirut', phone: '', address: '' }
  const [f, setF] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (f.name.trim().length < 2) err.name = 'Enter the hospital name.'
    if (!/^\S+@\S+\.\S+$/.test(f.email)) err.email = 'Enter a valid email.'
    if (f.password.length < 10) err.password = 'At least 10 characters.'
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    try {
      const r = await adminApi<{ hospital: AdminHospital }>(token, '/hospitals', 'POST', {
        name: f.name.trim(), email: f.email.trim(), password: f.password, city: f.city, phone: f.phone.trim() || undefined, address: f.address.trim() || undefined,
      })
      setF(empty)
      onCreated(r.hospital)
    } catch (e) {
      if (e instanceof ApiError) setErrors(Object.keys(e.fields).some((k) => k in empty) ? e.fields : e.status === 409 ? { email: e.message } : { form: e.message })
      else setErrors({ form: 'Could not create the account.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {errors.form && <p role="alert" className="rounded-control bg-brand-soft px-3.5 py-3 text-sm font-medium text-brand-dark sm:col-span-2">{errors.form}</p>}
      <Field label="Hospital name" htmlFor="c-name" error={errors.name} className="sm:col-span-2">
        <Input id="c-name" value={f.name} onChange={set('name')} placeholder="AUBMC Blood Bank" aria-invalid={!!errors.name} />
      </Field>
      <Field label="Sign-in email" htmlFor="c-email" error={errors.email}>
        <Input id="c-email" type="email" autoComplete="off" value={f.email} onChange={set('email')} aria-invalid={!!errors.email} />
      </Field>
      <Field label="First password" htmlFor="c-pw" error={errors.password} hint="Share it privately. They can change it in Settings.">
        <Input id="c-pw" type="text" autoComplete="off" value={f.password} onChange={set('password')} aria-invalid={!!errors.password} />
      </Field>
      <Field label="City" htmlFor="c-city">
        <Select id="c-city" value={f.city} onChange={set('city')}>{CITIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </Field>
      <Field label="Phone (optional)" htmlFor="c-phone" error={errors.phone}>
        <Input id="c-phone" value={f.phone} onChange={set('phone')} />
      </Field>
      <Field label="Address (optional)" htmlFor="c-addr" error={errors.address} className="sm:col-span-2">
        <Input id="c-addr" value={f.address} onChange={set('address')} />
      </Field>
      <div className="sm:col-span-2"><Button type="submit" disabled={busy}><Plus weight="bold" className="size-4" /> {busy ? 'Creating...' : 'Create account'}</Button></div>
    </form>
  )
}

function ResetRow({ token, h, onDone }: { token: string; h: AdminHospital; onDone: (msg: string, error?: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 10) return onDone('The new password needs at least 10 characters.', true)
    setBusy(true)
    try {
      await adminApi(token, `/hospitals/${h.id}/password`, 'POST', { password: pw })
      setPw('')
      setOpen(false)
      onDone(`New password set for ${h.name}. They were signed out everywhere.`)
    } catch (e) {
      onDone(e instanceof ApiError ? e.message : 'Could not reset', true)
    } finally {
      setBusy(false)
    }
  }

  return open ? (
    <form onSubmit={submit} className="flex items-center gap-2">
      <Input autoFocus type="text" autoComplete="off" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-9 w-44" aria-label={`New password for ${h.name}`} />
      <Button type="submit" size="sm" disabled={busy}>{busy ? '...' : 'Set'}</Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
    </form>
  ) : (
    <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><Key className="size-4" /> Reset password</Button>
  )
}

export default function Admin() {
  const [token, setTok] = useState(readKey)
  const [items, setItems] = useState<AdminHospital[] | null>(null)
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null)

  const saveToken = (t: string) => {
    try {
      if (t) sessionStorage.setItem(KEY, t)
      else sessionStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
    setTok(t)
  }

  const load = useCallback(() => {
    if (!token) return
    adminApi<{ items: AdminHospital[] }>(token, '/hospitals')
      .then((r) => setItems(r.items))
      .catch((e) => {
        // A token that stopped working (changed on the server) sends you back to the gate.
        if (e instanceof ApiError && (e.status === 404 || e.status === 401)) {
          setItems(null)
          saveToken('')
        } else setMsg({ text: e instanceof Error ? e.message : 'Could not load hospitals', error: true })
      })
  }, [token])
  useEffect(load, [load])

  return (
    <div className="min-h-[100dvh] bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <div className="flex items-center gap-3"><Logo /><span className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink-2"><ShieldCheck className="size-3.5" /> Admin</span></div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {token && <Button size="sm" variant="ghost" onClick={() => { saveToken(''); setItems(null) }}><SignOut className="size-4" /> Lock</Button>}
          </div>
        </div>
      </header>

      {!token ? (
        <div className="px-5"><Gate onToken={saveToken} /></div>
      ) : (
        <main className="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-8">
          {msg && <p role="status" className={msg.error ? 'rounded-control bg-brand-soft px-4 py-3 text-sm font-medium text-brand-dark' : 'rounded-control bg-ok-soft px-4 py-3 text-sm font-medium text-ink'}>{msg.text}</p>}
          <Card className="p-6">
            <h2 className="mb-1 text-lg font-bold">New hospital account</h2>
            <p className="mb-5 text-sm text-ink-3">Check the blood bank first. The account can post requests to every donor near it.</p>
            <CreateForm token={token} onCreated={(h) => { setMsg({ text: `${h.name} can now sign in with ${h.email}.` }); load() }} />
          </Card>
          <Card className="overflow-hidden">
            <h2 className="px-6 pb-3 pt-5 text-lg font-bold">Hospitals {items && <span className="text-ink-3">({items.length})</span>}</h2>
            {!items ? (
              <div className="p-6"><div className="skeleton h-24" /></div>
            ) : items.length === 0 ? (
              <EmptyState title="No hospitals yet" body="Create the first account above." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><Th>Hospital</Th><Th>City</Th><Th>Created</Th><Th /></tr></thead>
                  <tbody>
                    {items.map((h) => (
                      <tr key={h.id}>
                        <Td><div className="flex items-center gap-3"><Avatar name={h.name} /><div><b>{h.name}</b><div className="text-xs text-ink-3">{h.email}</div></div></div></Td>
                        <Td>{h.city}</Td>
                        <Td className="text-ink-2">{fmtDate(h.createdAt)}</Td>
                        <Td className="text-right"><ResetRow token={token} h={h} onDone={(text, error) => setMsg({ text, error })} /></Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </main>
      )}
    </div>
  )
}
