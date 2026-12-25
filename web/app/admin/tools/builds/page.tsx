'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import { useCopy } from '../../../assessments/copy'
import type { Schema } from '../../../articles/model'
import '../../../store/tools/tools.css'

export default function Page() {
  const t = useCopy()
  const [tools, setTools] = useState<Schema['ToolCard'][]>()
  const [tool, choose] = useState('')
  const [builds, setBuilds] = useState<Schema['BuildView'][]>([])
  const [version, bump] = useState(0)
  const [reason, setReason] = useState('')
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.GET('/v1/automation/admin', { cache: 'no-store' }).then(r => {
      if (r.data) setTools(r.data.items)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'offline')
    }).catch(() => say('offline'))
  }, [])
  useEffect(() => {
    if (!tool) return
    api.GET('/v1/downloads/admin/{tool}', { cache: 'no-store', params: { path: { tool } } })
      .then(r => setBuilds(r.data ?? [])).catch(() => say('offline'))
  }, [tool, version])
  async function run(work: (headers: Record<string, string>) => Promise<string>) {
    setBusy(true); say('')
    try { say(await work(await eligibilityHeaders())); bump(v => v + 1) }
    catch { say('offline') } finally { setBusy(false) }
  }
  const problem = (error: unknown) => (error as { title?: string } | undefined)?.title ?? t('Not allowed.', 'অনুমতি নেই।')
  function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = new FormData(form)
    void run(async headers => {
      const r = await fetch('/api/v1/downloads/admin/' + tool, { method: 'POST', headers, body })
      if (!r.ok) return problem(await r.json().catch(() => undefined))
      form.reset()
      return t('Uploaded and scanned.', 'আপলোড হয়েছে।')
    })
  }
  const act = (id: string, action: string) => run(async headers => {
    const r = await api.POST('/v1/downloads/admin/builds/{id}', { headers, params: { path: { id } }, body: { action, reason } })
    return r.data ? t('Done.', 'সম্পন্ন।') : problem(r.error)
  })
  const notify = (id: string) => run(async headers => {
    const r = await api.POST('/v1/downloads/admin/builds/{id}/notify', { headers, params: { path: { id } } })
    return r.data ? t('Members covered: ', 'প্রযোজ্য সদস্য: ') + r.data.eligible + ' · ' + t('notified: ', 'জানানো হয়েছে: ') + r.data.delivered : problem(r.error)
  })
  if (message === 'denied') return <main className="automation"><p role="alert">{t('Staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></main>
  return <main className="automation">
    <title>{t('Builds and updates', 'বিল্ড ও আপডেট') + ' | LogicMaple'}</title>
    <nav className="row"><a href="/admin">LogicMaple admin</a><a href="/admin/tools">{t('Tool products', 'টুল পণ্য')}</a><a href="/admin/support">{t('Support desk', 'সহায়তা')}</a></nav>
    <h1>{t('Builds and updates', 'বিল্ড ও আপডেট')}</h1>
    <p role="status">{message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    <label className="stack">{t('Tool', 'টুল')}<select value={tool} onChange={e => { choose(e.target.value); setBuilds([]) }}>
      <option value="">{tools ? t('Choose…', 'বেছে নিন') : t('Loading…', 'লোড হচ্ছে…')}</option>{tools?.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
    {tool && <>
      <form className="tool-filter" onSubmit={upload}>
        <label>{t('Published version', 'প্রকাশিত সংস্করণ')}<input name="version" required pattern="[0-9]+\.[0-9]+\.[0-9]+" placeholder="1.0.0" /></label>
        <label>{t('ZIP package, up to 20 MB', 'ZIP ফাইল, সর্বোচ্চ ২০ MB')}<input name="file" type="file" accept=".zip" required /></label>
        <label>{t('Installation guide', 'ইনস্টল নির্দেশিকা')}<textarea name="guide" required maxLength={4000} rows={4} /></label>
        <button disabled={busy}>{t('Upload and scan', 'আপলোড ও যাচাই')}</button>
      </form>
      <label className="stack">{t('Reason for release, withdrawal or discard', 'কারণ')}<input maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label>
      {!builds.length && <p>{t('No builds yet.', 'এখনও বিল্ড নেই।')}</p>}
      {builds.map(b => <article className="tool-card" key={b.id}>
        <strong>{b.version} · {b.state}{b.reason ? ' · ' + b.reason : ''}</strong>
        <small>{b.fileName} · {(Number(b.size) / 1024).toFixed(0)} KB<br />SHA-256 <code>{b.sha256}</code></small>
        <div className="row">
          {b.state === 'quarantined' && <button disabled={busy} onClick={() => act(b.id, 'scan')}>{t('Scan again', 'আবার যাচাই')}</button>}
          {(b.state === 'clean' || b.state === 'withdrawn') && <button disabled={busy} onClick={() => act(b.id, 'release')}>{b.state === 'clean' ? t('Approve and release', 'অনুমোদন ও প্রকাশ') : t('Restore release', 'আবার প্রকাশ')}</button>}
          {b.state === 'released' && <><button disabled={busy} onClick={() => act(b.id, 'withdraw')}>{t('Withdraw (roll back)', 'প্রত্যাহার')}</button>
            <button disabled={busy} onClick={() => notify(b.id)}>{t('Notify covered members', 'সদস্যদের জানান')}</button></>}
          {(b.state === 'quarantined' || b.state === 'clean') && <button disabled={busy} onClick={() => act(b.id, 'discard')}>{t('Discard', 'বাতিল')}</button>}
        </div>
      </article>)}
    </>}
  </main>
}
