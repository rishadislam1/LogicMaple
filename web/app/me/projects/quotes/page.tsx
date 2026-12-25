'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { quoteState, useStudioCopy } from '../../../services/copy'
import { QuoteDocument } from '../../../services/document'
import '../../../store/tools/tools.css'

export default function Page() {
  const { t, problem } = useStudioCopy()
  const [quotes, setQuotes] = useState<Schema['QuoteView'][]>()
  const [picked, pick] = useState('')
  const [against, compare] = useState('')
  const [version, bump] = useState(0)
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const brief = new URLSearchParams(window.location.search).get('brief')
    api.GET('/v1/studio/quotes', { cache: 'no-store' }).then(r => {
      if (r.data) setQuotes(r.data.filter(x => !brief || x.brief === brief))
      else say(r.response.status === 401 ? 'signin' : 'offline')
    }).catch(() => say('offline'))
  }, [version])
  const quote = quotes?.find(x => x.id === picked) ?? quotes?.[0]
  const other = quotes?.find(x => x.id === against && x.id !== quote?.id)
  async function decide(event: FormEvent<HTMLFormElement>, shown: Schema['QuoteView']) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form, (event.nativeEvent as SubmitEvent).submitter)
    setBusy(true); say('')
    try {
      // The exact version and content on screen are what gets decided.
      const r = await api.POST('/v1/studio/quotes/{id}/decision', { headers: await eligibilityHeaders(), params: { path: { id: shown.id } },
        body: { revision: Number(shown.revision), hash: shown.hash, action: String(fields.get('action')), confirm: fields.has('confirm'), note: String(fields.get('note') ?? '') || null } })
      if (r.data) { form.reset(); say(r.data.state === 'accepted' ? t('Accepted. Your project has been opened.', 'গৃহীত হয়েছে। প্রজেক্ট খোলা হয়েছে।') : t('Your answer was recorded.', 'আপনার উত্তর রাখা হয়েছে।')) }
      else say(problem(r.error))
      bump(v => v + 1)
    } catch { say('offline') } finally { setBusy(false) }
  }
  const title = t('My quotes', 'আমার কোটেশন')
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="row"><a href="/me/projects">{t('My enquiries', 'আমার অনুরোধ')}</a><a href="/services">{t('Studio services', 'স্টুডিও সেবা')}</a></nav>
    <h1 className="no-print">{title}</h1>
    <p role="status" className="no-print">{message === 'signin' ? <a href="/auth/sign-in">{t('Sign in to see your quotes', 'সাইন ইন করুন')}</a> : message === 'offline' ? t('Could not load. Reload the page.', 'লোড হয়নি।') : message}</p>
    {!quotes ? !message && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !quote ? <p>{t('No quote has been sent to you yet.', 'এখনও কোনো কোটেশন পাঠানো হয়নি।')}</p> : <>
      <div className="row no-print">
        <label className="stack">{t('Quote', 'কোটেশন')}<select value={quote.id} onChange={e => { pick(e.target.value); compare('') }}>
          {quotes.map(x => <option key={x.id} value={x.id}>{x.reference} · v{x.number} · {quoteState(x.state, t)}</option>)}</select></label>
        <label className="stack">{t('Compare with', 'তুলনা করুন')}<select value={other?.id ?? ''} onChange={e => compare(e.target.value)}>
          <option value="">{t('Nothing', 'কিছু না')}</option>{quotes.filter(x => x.id !== quote.id && x.brief === quote.brief).map(x => <option key={x.id} value={x.id}>v{x.number} · {quoteState(x.state, t)}</option>)}</select></label>
        <button type="button" onClick={() => window.print()}>{t('Print or save as PDF', 'প্রিন্ট বা PDF')}</button>
      </div>
      <div className="quote-compare"><QuoteDocument quote={quote} />{other && <QuoteDocument quote={other} />}</div>
      {quote.project && <p role="note" className="no-print">{t('This quote was accepted and a project was opened.', 'কোটেশন গৃহীত, প্রজেক্ট খোলা হয়েছে।')}</p>}
      {quote.state === 'sent' && <form key={quote.id + quote.revision} className="tool-filter" style={{ gridTemplateColumns: 'minmax(0, 40rem)' }} onSubmit={e => void decide(e, quote)}>
        <h2>{t('Your decision on version', 'আপনার সিদ্ধান্ত, সংস্করণ')} {quote.number}</h2>
        {quote.clientNote && <p role="note">{t('You asked for a change', 'আপনি পরিবর্তন চেয়েছেন')}: {quote.clientNote}</p>}
        <label>{t('What should change? (needed to request a change)', 'কী বদলাতে হবে?')}<textarea name="note" maxLength={1000} rows={3} /></label>
        <label className="row"><input type="checkbox" name="confirm" required /> <span>{t('I have read this version and confirm my choice.', 'আমি এই সংস্করণ পড়েছি এবং নিশ্চিত করছি।')}</span></label>
        <p className="row"><button name="action" value="accept" disabled={busy}>{t('Accept quote', 'গ্রহণ করুন')}</button>
          <button name="action" value="change" disabled={busy}>{t('Request a change', 'পরিবর্তন চান')}</button>
          <button name="action" value="decline" disabled={busy}>{t('Decline', 'প্রত্যাখ্যান')}</button></p>
        <p><small>{t('Accepting agrees the scope, price and schedule above. It takes no payment.', 'গ্রহণ করলে উপরের পরিধি, মূল্য ও সূচিতে সম্মত হন। এতে কোনো টাকা কাটা হয় না।')}</small></p>
      </form>}
    </>}
  </section>
}
