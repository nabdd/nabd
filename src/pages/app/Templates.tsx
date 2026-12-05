import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowCounterClockwise, LockSimple } from '@phosphor-icons/react'
import { Button, Card, EmptyState, Pill } from '@/components/ui'
import { EASE } from '@/components/motion'
import { api, ApiError, useApi } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/cn'
import { timeAgo } from '@/lib/format'
import type { TemplateItem, TemplateList } from '@/lib/types'
import { PageHeader, useToast } from './AppLayout'

const MAX = 500

/** What each placeholder looks like in the preview. */
function sample(hospital: string): Record<string, string> {
  return { firstName: 'Rami', hospital, code: 'NB-4471', title: 'Winter blood drive', location: 'AUB West Hall', date: 'Sat 12 Dec, 09:00' }
}

const fill = (body: string, values: Record<string, string>) => body.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m)

function Editor({ t, onSaved }: { t: TemplateItem; onSaved: () => void }) {
  const toast = useToast()
  const { hospital } = useAuth()
  const [body, setBody] = useState(t.body)
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null)
  const [err, setErr] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)

  const used = new Set([...body.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))
  const unknown = [...used].filter((v) => !t.variables.includes(v))
  const missing = t.required.filter((v) => !used.has(v))
  const singleLine = t.key === 'default_note'
  const problem = !body.trim()
    ? 'The message cannot be empty.'
    : unknown.length
      ? `Unknown placeholder: {${unknown[0]}}`
      : missing.length
        ? `Keep {${missing[0]}}: the donor needs it.`
        : singleLine && /\n/.test(body)
          ? 'This text must stay on one line.'
          : ''

  function insert(v: string) {
    const el = area.current
    const token = `{${v}}`
    if (!el) return setBody((b) => b + token)
    const { selectionStart: s, selectionEnd: e } = el
    const next = body.slice(0, s) + token + body.slice(e)
    setBody(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + token.length, s + token.length)
    })
  }

  async function save() {
    setBusy('save')
    setErr('')
    try {
      await api(`/templates/${t.key}`, { method: 'PUT', body: { body: body.trim() } })
      toast('Message saved')
      onSaved()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not save')
    } finally {
      setBusy(null)
    }
  }

  async function reset() {
    setBusy('reset')
    setErr('')
    try {
      await api(`/templates/${t.key}`, { method: 'DELETE' })
      setBody(t.defaultBody)
      toast('Back to the default text')
      onSaved()
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not reset')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-bold">{t.label}</h2>
          <div className="mt-1 text-[13px] text-ink-3">{t.custom && t.updatedAt ? `Edited ${timeAgo(t.updatedAt)}` : 'Default text'}</div>
        </div>
        {t.custom && <Pill tone="blue">Custom</Pill>}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-2.5">
          <textarea
            ref={area}
            value={body}
            onChange={(e) => setBody(e.target.value.slice(0, MAX))}
            rows={singleLine ? 2 : 3}
            aria-label={t.label}
            aria-invalid={!!problem}
            className="w-full resize-y rounded-control border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 aria-[invalid=true]:border-brand"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {t.variables.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => insert(v)}
                title={`Insert {${v}}`}
                className={cn('rounded-full border px-2.5 py-1 font-mono text-xs transition-colors', used.has(v) ? 'border-brand-tint bg-brand-soft text-brand-dark' : 'border-line text-ink-2 hover:bg-surface-2')}
              >
                {`{${v}}`}
              </button>
            ))}
            <span className="ml-auto text-xs tabular-nums text-ink-3">{body.length}/{MAX}</span>
          </div>
          {(problem || err) && <p role="alert" className="text-[13px] font-medium text-brand-dark">{problem || err}</p>}
          <div className="mt-1 flex flex-wrap gap-2">
            <Button size="sm" onClick={save} disabled={!!busy || !!problem || body.trim() === t.body}>{busy === 'save' ? 'Saving...' : 'Save'}</Button>
            {(t.custom || body !== t.body) && (
              <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => (t.custom ? reset() : setBody(t.body))}>
                <ArrowCounterClockwise className="size-4" /> {t.custom ? 'Reset to default' : 'Undo changes'}
              </Button>
            )}
          </div>
        </div>

        {/* WhatsApp-style preview with sample values */}
        <div className="rounded-control bg-[#efe7de] p-3 dark:bg-[#0b141a]">
          <div className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-[#54656f] dark:text-[#8696a0]">Preview</div>
          <div className="ml-auto w-fit max-w-full whitespace-pre-wrap break-words rounded-lg rounded-tr-none bg-white px-3 py-2 text-[13.5px] leading-snug text-[#111b21] shadow-sm dark:bg-[#202c33] dark:text-[#e9edef]">
            {fill(body, sample(hospital?.name ?? 'Your hospital')) || <span className="text-[#8696a0]">Empty message</span>}
          </div>
        </div>
      </div>
    </Card>
  )
}

export default function Templates() {
  const { data, error, reload } = useApi<TemplateList>('/templates')

  return (
    <>
      <PageHeader title="Message templates" sub="The replies donors get on WhatsApp after they tap a button" />
      <div className="flex flex-col gap-5 p-4 sm:p-9">
        {data && (
          <Card className="flex gap-3 bg-surface-2 p-4 text-sm text-ink-2">
            <LockSimple weight="duotone" className="mt-0.5 size-5 shrink-0 text-ink-3" />
            <div>
              The first message of a request or drive is a template approved by Meta (<code className="text-xs">{data.approved.request}</code>, <code className="text-xs">{data.approved.drive}</code>) and cannot be edited here.
              The texts below are sent inside a conversation the donor already opened, so you can reword them freely.
            </div>
          </Card>
        )}
        {error && !data ? (
          <Card><EmptyState title="Could not load the templates" body={error.message} action={<Button size="sm" variant="ghost" onClick={reload}>Try again</Button>} /></Card>
        ) : !data ? (
          [0, 1, 2].map((i) => <div key={i} className="skeleton h-48 rounded-card" />)
        ) : (
          data.items.map((t, i) => (
            <motion.div key={t.key} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.45, ease: EASE }}>
              <Editor key={t.body + t.custom} t={t} onSaved={reload} />
            </motion.div>
          ))
        )}
      </div>
    </>
  )
}
