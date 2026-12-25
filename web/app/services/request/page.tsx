'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import type { Schema } from '../../articles/model'
import { kinds, useStudioCopy } from '../copy'
import '../../store/tools/tools.css'

// Every answer starts empty. Nothing is copied from a student profile.
const blank = { projectType: '', goal: '', features: '', currency: 'BDT', budgetFrom: '', budgetTo: '', targetDate: '', contactMethod: 'email', contact: '' }

export default function Page() {
  const { t, type, state, problem } = useStudioCopy()
  const [form, setForm] = useState(blank)
  const [brief, setBrief] = useState<Schema['BriefView']>()
  const [phase, setPhase] = useState<'loading' | 'visitor' | 'ready' | 'missing'>('loading')
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  // One id per enquiry, so a retried save or send never creates a second one.
  const id = useRef('')
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const wanted = query.get('id')
    id.current = wanted ?? crypto.randomUUID()
    api.GET('/v1/studio/briefs', { cache: 'no-store' }).then(r => {
      if (!r.data) return setPhase('visitor')
      const found = r.data.find(x => x.id === wanted)
      if (found) adopt(found)
      else if (kinds.includes(query.get('type') ?? '')) setForm(f => ({ ...f, projectType: query.get('type')! }))
      setPhase(wanted && !found ? 'missing' : 'ready')
    }).catch(() => say('offline'))
  }, [])
  function adopt(view: Schema['BriefView']) {
    setBrief(view)
    const e = view.enquiry
    if (e) setForm({ ...e, budgetFrom: String(e.budgetFrom ?? ''), budgetTo: String(e.budgetTo ?? ''), targetDate: e.targetDate ?? '' })
  }
  const set = (name: keyof typeof blank) => (e: { target: { value: string } }) => setForm(f => ({ ...f, [name]: e.target.value }))
  async function save(headers: Record<string, string>) {
    const enquiry = { ...form, budgetFrom: form.budgetFrom === '' ? null : Number(form.budgetFrom), budgetTo: form.budgetTo === '' ? null : Number(form.budgetTo), targetDate: form.targetDate || null }
    const r = await api.PUT('/v1/studio/briefs/{id}', { headers, params: { path: { id: id.current } }, body: { revision: Number(brief?.revision ?? 0), enquiry } })
    if (!r.data) throw r.error
    adopt(r.data)
    return r.data
  }
  async function run(work: (headers: Record<string, string>) => Promise<string>) {
    setBusy(true); say('')
    try { say(await work(await eligibilityHeaders())) }
    catch (error) { say(problem(error)) } finally { setBusy(false) }
  }
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const consent = new FormData(event.currentTarget).has('consent')
    void run(async headers => {
      const saved = await save(headers)
      const r = await api.POST('/v1/studio/briefs/{id}/submit', { headers, params: { path: { id: id.current } }, body: { revision: Number(saved.revision), consent } })
      if (!r.data) throw r.error
      adopt(r.data)
      return ''
    })
  }
  const keep = () => run(async headers => { await save(headers); return t('Draft saved.', 'খসড়া সংরক্ষিত।') })
  const attach = (file: File) => run(async headers => {
    await (brief ? Promise.resolve(brief) : save(headers))
    const body = new FormData()
    body.set('file', file)
    const r = await fetch('/api/v1/studio/briefs/' + id.current + '/files', { method: 'POST', headers, body })
    if (!r.ok) throw await r.json().catch(() => undefined)
    adopt(await r.json())
    return t('File added.', 'ফাইল যোগ হয়েছে।')
  })
  const detach = (file: string) => run(async headers => {
    const r = await api.DELETE('/v1/studio/briefs/{id}/files/{file}', { headers, params: { path: { id: id.current, file } } })
    if (!r.data) throw r.error
    adopt(r.data)
    return t('File removed.', 'ফাইল সরানো হয়েছে।')
  })
  const editable = !brief || brief.state === 'draft' || brief.state === 'needs-info'
  const title = t('Request a project', 'প্রজেক্টের অনুরোধ')
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="row"><a href="/services">{t('Studio services', 'স্টুডিও সেবা')}</a><a href="/me/projects">{t('My enquiries', 'আমার অনুরোধ')}</a></nav>
    <h1>{title}</h1>
    <p role="status">{message === 'offline' ? t('Could not load. Reload the page.', 'লোড হয়নি।') : message}</p>
    {phase === 'loading' ? message !== 'offline' && <p>{t('Loading…', 'লোড হচ্ছে…')}</p>
      : phase === 'visitor' ? <p><a href="/auth/sign-in">{t('Sign in to write your brief', 'বিবরণ লিখতে সাইন ইন করুন')}</a></p>
      : phase === 'missing' ? <p role="alert">{t('That enquiry was not found.', 'অনুরোধটি পাওয়া যায়নি।')}</p>
      : !editable && brief ? <div className="tool-card">
        <h2>{brief.state === 'withdrawn' ? t('Withdrawn', 'প্রত্যাহার করা হয়েছে') : t('Your brief was received', 'আপনার অনুরোধ পাওয়া গেছে')}</h2>
        <p>{t('Reference', 'রেফারেন্স')} <strong>{brief.reference}</strong> · {state(brief.state)}{brief.submitted && ' · ' + new Date(brief.submitted).toLocaleString()}</p>
        <p><a href="/me/projects">{t('Follow it in my enquiries', 'আমার অনুরোধে দেখুন')}</a></p>
      </div>
      : <form className="tool-filter" onSubmit={send} autoComplete="off" style={{ gridTemplateColumns: 'minmax(0, 40rem)' }}>
        {brief?.message && <p role="note"><strong>{t('Our question', 'আমাদের প্রশ্ন')}:</strong> {brief.message}</p>}
        <label>{t('Project type', 'প্রজেক্টের ধরন')}<select required value={form.projectType} onChange={set('projectType')}>
          <option value="">{t('Choose…', 'বেছে নিন')}</option>{kinds.map(k => <option key={k} value={k}>{type(k)}</option>)}</select></label>
        <label>{t('What should it achieve?', 'কী অর্জন করতে চান?')}<textarea required minLength={20} maxLength={2000} rows={4} value={form.goal} onChange={set('goal')} /></label>
        <label>{t('Features you need', 'যে ফিচারগুলো দরকার')}<textarea required maxLength={4000} rows={5} value={form.features} onChange={set('features')} /></label>
        <fieldset><legend>{t('Budget range (optional)', 'বাজেট (ঐচ্ছিক)')}</legend>
          <label>{t('Currency', 'মুদ্রা')}<select value={form.currency} onChange={set('currency')}>{['BDT', 'USD', 'EUR', 'GBP'].map(c => <option key={c}>{c}</option>)}</select></label>
          <label>{t('From', 'থেকে')}<input type="number" min="0" step="0.01" inputMode="decimal" value={form.budgetFrom} onChange={set('budgetFrom')} /></label>
          <label>{t('To', 'পর্যন্ত')}<input type="number" min="0" step="0.01" inputMode="decimal" value={form.budgetTo} onChange={set('budgetTo')} /></label>
        </fieldset>
        <label>{t('Target date (optional)', 'লক্ষ্য তারিখ (ঐচ্ছিক)')}<input type="date" value={form.targetDate} onChange={set('targetDate')} /></label>
        <label>{t('Preferred contact', 'যোগাযোগের মাধ্যম')}<select value={form.contactMethod} onChange={set('contactMethod')}>
          <option value="email">{t('Email', 'ইমেইল')}</option><option value="phone">{t('Phone', 'ফোন')}</option><option value="whatsapp">WhatsApp</option></select></label>
        <label>{form.contactMethod === 'email' ? t('Email address', 'ইমেইল ঠিকানা') : t('Phone number with country code', 'দেশের কোডসহ ফোন নম্বর')}
          <input required maxLength={254} type={form.contactMethod === 'email' ? 'email' : 'tel'} value={form.contact} onChange={set('contact')} /></label>
        <label>{t('Attach a file (PDF, PNG or JPEG, up to 5 MB, five at most)', 'ফাইল যোগ করুন (PDF, PNG, JPEG, সর্বোচ্চ ৫ MB)')}
          <input type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void attach(file) }} /></label>
        {!!brief?.files.length && <ul>{brief.files.map(f => <li key={f.id}>
          {f.state === 'clean' ? <a href={'/api/v1/studio/briefs/' + brief.id + '/files/' + f.id} download>{f.name}</a> : f.name + ' · ' + t('held until it is scanned', 'যাচাই পর্যন্ত আটকে')}
          {' '}<button type="button" disabled={busy} onClick={() => detach(f.id)}>{t('Remove', 'সরান')}<span className="sr-only"> {f.name}</span></button></li>)}</ul>}
        <p><small>{t('Never send passwords, hosting logins or other secrets. If we need access later, we will ask for it safely.', 'পাসওয়ার্ড বা গোপন তথ্য পাঠাবেন না।')}</small></p>
        <label className="row"><input type="checkbox" name="consent" required /> <span>{t('I agree that LogicMaple staff may use these details to reply about this project.', 'এই প্রজেক্টের উত্তরের জন্য এই তথ্য ব্যবহারে আমি সম্মত।')} <a href="/policies">{t('Policies', 'নীতিমালা')}</a></span></label>
        <p className="row"><button disabled={busy}>{t('Send brief', 'অনুরোধ পাঠান')}</button><button type="button" disabled={busy} onClick={keep}>{t('Save draft', 'খসড়া রাখুন')}</button></p>
      </form>}
  </section>
}
