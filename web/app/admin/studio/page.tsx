'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import type { Schema } from '../../articles/model'
import { kinds, useStudioCopy } from '../../services/copy'
import '../../store/tools/tools.css'

const lines = (value: FormDataEntryValue | null) => String(value ?? '').split('\n').map(x => x.trim()).filter(Boolean)

export default function Page() {
  const { t, type, state, problem } = useStudioCopy()
  const [queue, setQueue] = useState<Schema['BriefView'][]>()
  // Only an administrator or owner receives the content editor.
  const [content, setContent] = useState<Schema['StudioContent']>()
  const [filter, setFilter] = useState('')
  const [kind, choose] = useState('website')
  const [sample, pick] = useState<{ id: string; value?: Schema['SampleInput'] }>({ id: '' })
  const [version, bump] = useState(0)
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.GET('/v1/admin/studio/briefs', { cache: 'no-store', params: { query: { state: filter || undefined } } }).then(r => {
      if (r.data) setQueue(r.data)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'offline')
    }).catch(() => say('offline'))
    api.GET('/v1/admin/studio/content', { cache: 'no-store' }).then(r => setContent(r.data)).catch(() => say('offline'))
  }, [filter, version])
  async function run(work: (headers: Record<string, string>) => Promise<{ data?: unknown; error?: unknown }>) {
    setBusy(true); say('')
    try {
      const r = await work(await eligibilityHeaders())
      say(r.data ? t('Saved.', 'সংরক্ষিত।') : problem(r.error))
      bump(v => v + 1)
    } catch { say('offline') } finally { setBusy(false) }
  }
  function triage(event: FormEvent<HTMLFormElement>, x: Schema['BriefView']) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
    void run(headers => api.POST('/v1/admin/studio/briefs/{id}', {
      headers, params: { path: { id: x.id } },
      body: { revision: Number(x.revision), action: String(fields.get('action')), email: String(fields.get('email') ?? '') || null, message: String(fields.get('message') ?? '') || null }
    }))
  }
  function saveService(event: FormEvent<HTMLFormElement>, current: Schema['ServiceView']) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const text = (language: string) => ({ title: String(f.get(language + 'title')), summary: String(f.get(language + 'summary')), examples: lines(f.get(language + 'examples')), exclusions: lines(f.get(language + 'exclusions')) })
    void run(headers => api.PUT('/v1/admin/studio/services', { headers, body: { kind: current.kind, revision: Number(current.revision), en: text('en'), bn: text('bn'), published: f.has('published') } }))
  }
  function saveSample(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const f = new FormData(event.currentTarget)
    const value = (name: string) => String(f.get(name) ?? '').trim() || null
    const id = sample.id || crypto.randomUUID()
    void run(async headers => {
      const r = await api.PUT('/v1/admin/studio/samples/{id}', { headers, params: { path: { id } }, body: {
        revision: Number(sample.value?.revision ?? 0), service: String(f.get('service')), title: String(f.get('title')), summary: String(f.get('summary')), link: value('link'),
        approvedBy: value('approvedBy'), approvedOn: value('approvedOn'), approvalReference: value('approvalReference'), published: f.has('published') } })
      if (r.data) pick({ id, value: r.data.sample })
      return r
    })
  }
  if (message === 'denied') return <main className="automation"><p role="alert">{t('Project staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></main>
  const service = content?.services.find(x => x.kind === kind)
  return <main className="automation">
    <title>{'Studio | LogicMaple admin'}</title>
    <nav className="row"><a href="/admin">LogicMaple admin</a><a href="/admin/studio/finance">{t('Reconciliation', 'হিসাব মিলান')}</a><a href="/admin/studio/projects">{t('Work calendar', 'কাজের ক্যালেন্ডার')}</a><a href="/services">{t('Public page', 'পাবলিক পাতা')}</a></nav>
    <h1>{t('Studio enquiries', 'স্টুডিও অনুরোধ')}</h1>
    <p role="status">{message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    <label className="stack">{t('State', 'অবস্থা')}<select value={filter} onChange={e => setFilter(e.target.value)}>
      <option value="">{t('All', 'সব')}</option>{['submitted', 'in-review', 'needs-info', 'accepted', 'declined', 'withdrawn'].map(s => <option key={s} value={s}>{state(s)}</option>)}</select></label>
    {!queue ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !queue.length ? <p>{t('No enquiries here.', 'কোনো অনুরোধ নেই।')}</p> : queue.map(x => <article className="tool-card" key={x.id}>
      <h2>{x.reference} · {state(x.state)}</h2>
      <p>{x.mine ? t('Assigned to you', 'আপনার দায়িত্বে') : x.assigned ? t('Assigned', 'দায়িত্ব দেওয়া হয়েছে') : t('Unassigned', 'কারও দায়িত্বে নেই')}</p>
      {x.enquiry && <dl>
        <div><dt>{t('Type', 'ধরন')}</dt><dd>{type(x.enquiry.projectType)}</dd></div>
        <div><dt>{t('Goal', 'লক্ষ্য')}</dt><dd>{x.enquiry.goal}</dd></div>
        <div><dt>{t('Budget', 'বাজেট')}</dt><dd>{x.enquiry.currency} {x.enquiry.budgetFrom ?? '?'} – {x.enquiry.budgetTo ?? '?'}</dd></div>
        <div><dt>{t('Target date', 'লক্ষ্য তারিখ')}</dt><dd>{x.enquiry.targetDate ?? '—'}</dd></div>
        {x.enquiry.contact && <><div><dt>{t('Features', 'ফিচার')}</dt><dd>{x.enquiry.features}</dd></div><div><dt>{x.enquiry.contactMethod}</dt><dd>{x.enquiry.contact}</dd></div></>}
      </dl>}
      {!!x.files.length && <ul>{x.files.map(f => <li key={f.id}>{f.state === 'clean' ? <a href={'/api/v1/studio/briefs/' + x.id + '/files/' + f.id} download>{f.name}</a> : f.name + ' · ' + t('held until scanned', 'যাচাই বাকি')}</li>)}</ul>}
      {x.state !== 'withdrawn' && (x.mine || content) && <p><a href={'/admin/studio/quotes?brief=' + x.id}>{t('Quotes', 'কোটেশন')}<span className="sr-only"> {x.reference}</span></a></p>}
      {!['declined', 'withdrawn', 'accepted'].includes(x.state) && <form className="tool-filter" onSubmit={e => triage(e, x)}>
        {!x.assigned && <button name="action" value="claim" disabled={busy}>{t('Take this enquiry', 'দায়িত্ব নিন')}</button>}
        {content && <><label>{t('Project manager email', 'প্রজেক্ট ম্যানেজারের ইমেইল')}<input name="email" type="email" autoComplete="off" /></label><button name="action" value="assign" disabled={busy}>{t('Assign', 'দায়িত্ব দিন')}</button></>}
        {(x.mine || content) && <>
          {x.state === 'submitted' && <button name="action" value="review" disabled={busy}>{t('Start review', 'পর্যালোচনা শুরু')}</button>}
          <label>{t('Message to the client', 'গ্রাহকের জন্য বার্তা')}<input name="message" maxLength={1000} /></label>
          {x.state !== 'needs-info' && <button name="action" value="ask" disabled={busy}>{t('Ask a question', 'প্রশ্ন করুন')}</button>}
          <button name="action" value="decline" disabled={busy}>{t('Decline', 'প্রত্যাখ্যান')}</button>
        </>}
      </form>}
    </article>)}

    {content && service && <>
      <h2>{t('Service pages', 'সেবার পাতা')}</h2>
      <label className="stack">{t('Service', 'সেবা')}<select value={kind} onChange={e => choose(e.target.value)}>{kinds.map(k => <option key={k} value={k}>{type(k)}</option>)}</select></label>
      <form className="tool-filter" key={service.kind + service.revision} onSubmit={e => saveService(e, service)}>
        {(['en', 'bn'] as const).map(l => <fieldset key={l}><legend>{l === 'en' ? 'English' : 'বাংলা'}</legend>
          <label>{t('Title', 'শিরোনাম')}<input name={l + 'title'} required maxLength={80} defaultValue={service[l].title} /></label>
          <label>{t('Summary', 'সারসংক্ষেপ')}<textarea name={l + 'summary'} required maxLength={400} rows={3} defaultValue={service[l].summary} /></label>
          <label>{t('Scope examples, one per line', 'উদাহরণ, প্রতি লাইনে একটি')}<textarea name={l + 'examples'} required rows={4} defaultValue={service[l].examples.join('\n')} /></label>
          <label>{t('Exclusions, one per line', 'বাদ, প্রতি লাইনে একটি')}<textarea name={l + 'exclusions'} required rows={4} defaultValue={service[l].exclusions.join('\n')} /></label>
        </fieldset>)}
        <label className="row"><input type="checkbox" name="published" defaultChecked={service.published} /> {t('Published', 'প্রকাশিত')}</label>
        <button disabled={busy}>{t('Save service', 'সেবা সংরক্ষণ')}</button>
      </form>
      <h2>{t('Work samples', 'কাজের নমুনা')}</h2>
      <label className="stack">{t('Sample', 'নমুনা')}<select value={sample.id} onChange={e => pick({ id: e.target.value, value: content.samples.find(x => x.id === e.target.value)?.sample })}>
        <option value="">{t('New sample', 'নতুন নমুনা')}</option>{content.samples.map(x => <option key={x.id} value={x.id}>{x.sample.title}{x.sample.published ? '' : ' · ' + t('hidden', 'লুকানো')}</option>)}</select></label>
      <form className="tool-filter" key={sample.id + (sample.value?.revision ?? 0)} onSubmit={saveSample}>
        <label>{t('Service', 'সেবা')}<select name="service" defaultValue={sample.value?.service ?? kind}>{kinds.map(k => <option key={k} value={k}>{type(k)}</option>)}</select></label>
        <label>{t('Sample title', 'নমুনার শিরোনাম')}<input name="title" required maxLength={100} defaultValue={sample.value?.title} /></label>
        <label>{t('What was done', 'কী করা হয়েছে')}<textarea name="summary" required maxLength={600} rows={3} defaultValue={sample.value?.summary} /></label>
        <label>{t('HTTPS link (optional)', 'লিংক (ঐচ্ছিক)')}<input name="link" type="url" maxLength={300} defaultValue={sample.value?.link ?? ''} /></label>
        <label>{t('Client who approved', 'অনুমোদনকারী গ্রাহক')}<input name="approvedBy" maxLength={120} defaultValue={sample.value?.approvedBy ?? ''} /></label>
        <label>{t('Approval date', 'অনুমোদনের তারিখ')}<input name="approvedOn" type="date" defaultValue={sample.value?.approvedOn ?? ''} /></label>
        <label>{t('Where the approval is recorded', 'অনুমোদনের রেকর্ড কোথায়')}<input name="approvalReference" maxLength={200} defaultValue={sample.value?.approvalReference ?? ''} /></label>
        <label className="row"><input type="checkbox" name="published" defaultChecked={sample.value?.published} /> {t('Publish (needs recorded approval)', 'প্রকাশ (অনুমোদন প্রয়োজন)')}</label>
        <button disabled={busy}>{t('Save sample', 'নমুনা সংরক্ষণ')}</button>
      </form>
    </>}
  </main>
}
