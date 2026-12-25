'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { money, useStudioCopy } from '../../../services/copy'
import { QuoteDocument } from '../../../services/document'
import '../../../store/tools/tools.css'

type Row = { title: string; amount: string; paymentDue: string }
const blank = { title: '', deliverables: '', exclusions: '', revisions: '2', starts: '', delivers: '', currency: 'BDT', taxPercent: '0', validUntil: '', zone: 'Asia/Dhaka', release: false, milestones: [{ title: '', amount: '', paymentDue: '' }] as Row[] }
const lines = (value: string) => value.split('\n').map(x => x.trim()).filter(Boolean)
const cents = (value: string) => Math.round(Number(value || 0) * 100)

export default function Page() {
  const { t, problem } = useStudioCopy()
  const [quotes, setQuotes] = useState<Schema['QuoteView'][]>()
  const [open, choose] = useState('')
  const [form, setForm] = useState(blank)
  const [version, bump] = useState(0)
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  const brief = useRef('')
  const fresh = useRef('')
  useEffect(() => {
    brief.current = new URLSearchParams(window.location.search).get('brief') ?? ''
    api.GET('/v1/admin/studio/briefs/{brief}/quotes', { cache: 'no-store', params: { path: { brief: brief.current } } }).then(r => {
      if (r.data) setQuotes(r.data)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'missing')
    }).catch(() => say('offline'))
  }, [version])
  const current = quotes?.find(x => x.id === open)
  function load(id: string) {
    choose(id); say('')
    const q = quotes?.find(x => x.id === id)?.terms
    setForm(q ? { title: q.title, deliverables: q.deliverables.join('\n'), exclusions: q.exclusions.join('\n'), revisions: String(q.revisions), starts: q.starts, delivers: q.delivers,
      currency: q.currency, taxPercent: String(q.taxPercent), validUntil: q.validUntil, zone: q.zone, release: !!q.handoverAfterPayment, milestones: q.milestones.map(m => ({ title: m.title, amount: String(m.amount), paymentDue: m.paymentDue })) } : blank)
  }
  const subtotal = form.milestones.reduce((sum, m) => sum + cents(m.amount), 0)
  const tax = Math.round(subtotal * cents(form.taxPercent) / 10000)
  const set = (name: keyof typeof blank) => (e: { target: { value: string } }) => setForm(f => ({ ...f, [name]: e.target.value }))
  const row = (i: number, name: keyof Row, value: string) => setForm(f => ({ ...f, milestones: f.milestones.map((m, n) => n === i ? { ...m, [name]: value } : m) }))
  async function run(work: (headers: Record<string, string>) => Promise<string>) {
    setBusy(true); say('')
    try { say(await work(await eligibilityHeaders())); bump(v => v + 1) }
    catch { say('offline') } finally { setBusy(false) }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const editing = current?.state === 'draft' ? current : undefined
    // A retried first save keeps its id, so it cannot make two drafts.
    const id = editing?.id ?? (fresh.current ||= crypto.randomUUID())
    void run(async headers => {
      const r = await api.PUT('/v1/admin/studio/quotes/{id}', { headers, params: { path: { id } }, body: { brief: brief.current, revision: Number(editing?.revision ?? 0), terms: {
        title: form.title, deliverables: lines(form.deliverables), exclusions: lines(form.exclusions), revisions: Number(form.revisions), starts: form.starts, delivers: form.delivers,
        milestones: form.milestones.map(m => ({ title: m.title, amount: cents(m.amount) / 100, paymentDue: m.paymentDue })), currency: form.currency,
        subtotal: subtotal / 100, taxPercent: Number(form.taxPercent), tax: tax / 100, total: (subtotal + tax) / 100, validUntil: form.validUntil, zone: form.zone, handoverAfterPayment: form.release } } })
      if (!r.data) return problem(r.error)
      fresh.current = ''; choose(r.data.id)
      return t('Draft saved. A second person must approve it.', 'খসড়া সংরক্ষিত। দ্বিতীয় একজনের অনুমোদন লাগবে।')
    })
  }
  const step = (q: Schema['QuoteView'], action: string) => run(async headers => {
    const r = await api.POST('/v1/admin/studio/quotes/{id}', { headers, params: { path: { id: q.id } }, body: { revision: Number(q.revision), action } })
    if (!r.response.ok) return problem((r as { error?: unknown }).error)
    if (action === 'discard') { choose(''); setForm(blank); return t('Draft discarded.', 'খসড়া বাতিল।') }
    return t('Sent to the client.', 'গ্রাহকের কাছে পাঠানো হয়েছে।')
  })
  if (message === 'denied' || message === 'missing') return <main className="automation"><p role="alert">{message === 'denied' ? t('Project staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।') : t('That enquiry is not assigned to you.', 'অনুরোধটি আপনার দায়িত্বে নেই।')} <a href="/admin/studio">{t('Back to enquiries', 'ফিরে যান')}</a></p></main>
  return <main className="automation">
    <title>Quotes | LogicMaple admin</title>
    <nav className="row"><a href="/admin/studio">{t('Studio enquiries', 'স্টুডিও অনুরোধ')}</a></nav>
    <h1>{t('Quote builder', 'কোটেশন তৈরি')}</h1>
    <p role="status" className="no-print">{message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    {!quotes ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      <label className="stack">{t('Version', 'সংস্করণ')}<select value={open} onChange={e => load(e.target.value)}>
        <option value="">{t('New version', 'নতুন সংস্করণ')}</option>{quotes.map(x => <option key={x.id} value={x.id}>v{x.number} · {x.state}</option>)}</select></label>
      {current?.clientNote && <p role="note"><strong>{t('Client asked', 'গ্রাহক বলেছেন')}:</strong> {current.clientNote}</p>}
      {current && <><QuoteDocument quote={current} />
        <p className="row"><button type="button" onClick={() => window.print()}>{t('Print or save as PDF', 'প্রিন্ট বা PDF')}</button>
          {current.state === 'draft' && <><button disabled={busy} onClick={() => step(current, 'send')}>{t('Approve and send', 'অনুমোদন করে পাঠান')}</button>
            <button disabled={busy} onClick={() => step(current, 'discard')}>{t('Discard draft', 'খসড়া বাতিল')}</button></>}</p></>}
      <form className="tool-filter" style={{ gridTemplateColumns: 'minmax(0, 46rem)' }} onSubmit={save}>
        <h2>{current?.state === 'draft' ? t('Edit draft', 'খসড়া সম্পাদনা') : current ? t('Start a new version from this one', 'এটি থেকে নতুন সংস্করণ') : t('Write a quote', 'কোটেশন লিখুন')}</h2>
        <label>{t('Title', 'শিরোনাম')}<input required maxLength={120} value={form.title} onChange={set('title')} /></label>
        <label>{t('Deliverables, one per line', 'ডেলিভারেবল, প্রতি লাইনে একটি')}<textarea required rows={4} value={form.deliverables} onChange={set('deliverables')} /></label>
        <label>{t('Exclusions, one per line', 'বাদ, প্রতি লাইনে একটি')}<textarea required rows={3} value={form.exclusions} onChange={set('exclusions')} /></label>
        <label>{t('Revision rounds', 'সংশোধন রাউন্ড')}<input type="number" min="0" max="20" required value={form.revisions} onChange={set('revisions')} /></label>
        <label className="row"><input type="checkbox" checked={form.release} onChange={e => setForm(f => ({ ...f, release: e.target.checked }))} /> <span>{t('Hand over repository and hosting only after full payment', 'পূর্ণ পরিশোধের পর রিপোজিটরি ও হোস্টিং হস্তান্তর')}</span></label>
        <label>{t('Start date', 'শুরুর তারিখ')}<input type="date" required value={form.starts} onChange={set('starts')} /></label>
        <label>{t('Delivery date', 'ডেলিভারির তারিখ')}<input type="date" required value={form.delivers} onChange={set('delivers')} /></label>
        <label>{t('Currency', 'মুদ্রা')}<select value={form.currency} onChange={set('currency')}>{['BDT', 'USD', 'EUR', 'GBP'].map(c => <option key={c}>{c}</option>)}</select></label>
        {form.milestones.map((m, i) => <fieldset key={i}><legend>{t('Milestone', 'মাইলস্টোন')} {i + 1}</legend>
          <label>{t('Milestone title', 'মাইলস্টোনের নাম')}<input required maxLength={120} value={m.title} onChange={e => row(i, 'title', e.target.value)} /></label>
          <label>{t('Amount before tax', 'কর ছাড়া টাকা')}<input type="number" required min="0.01" step="0.01" value={m.amount} onChange={e => row(i, 'amount', e.target.value)} /></label>
          <label>{t('Payment due', 'পরিশোধের তারিখ')}<input type="date" required value={m.paymentDue} onChange={e => row(i, 'paymentDue', e.target.value)} /></label>
          {form.milestones.length > 1 && <button type="button" onClick={() => setForm(f => ({ ...f, milestones: f.milestones.filter((_, n) => n !== i) }))}>{t('Remove milestone', 'বাদ দিন')} {i + 1}</button>}
        </fieldset>)}
        {form.milestones.length < 20 && <button type="button" onClick={() => setForm(f => ({ ...f, milestones: [...f.milestones, { title: '', amount: '', paymentDue: '' }] }))}>{t('Add milestone', 'মাইলস্টোন যোগ')}</button>}
        <label>{t('Tax percent', 'করের হার')}<input type="number" required min="0" max="100" step="0.01" value={form.taxPercent} onChange={set('taxPercent')} /></label>
        <label>{t('Valid until', 'মেয়াদ')}<input type="date" required value={form.validUntil} onChange={set('validUntil')} /></label>
        <label>{t('Time zone for validity', 'টাইম জোন')}<input required value={form.zone} onChange={set('zone')} /></label>
        <p><strong>{t('Subtotal', 'উপমোট')} {money(form.currency, subtotal / 100)} · {t('Tax', 'কর')} {money(form.currency, tax / 100)} · {t('Total', 'মোট')} {money(form.currency, (subtotal + tax) / 100)}</strong></p>
        <button disabled={busy}>{t('Save draft', 'খসড়া রাখুন')}</button>
      </form>
    </>}
  </main>
}
