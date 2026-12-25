'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { money, useStudioCopy } from '../../../services/copy'
import { useProjectSignals } from '../../../services/live'
import '../../../store/tools/tools.css'

type Account = Schema['ProjectAccount']

export default function Page() {
  const { t, problem } = useStudioCopy()
  const [id, setId] = useState('')
  const [data, setData] = useState<Account>()
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  // One operation identifier per intended action, so a retry is not a second payment or refund.
  const keys = useRef(new Map<string, string>())
  const key = (action: string) => keys.current.get(action) ?? keys.current.set(action, crypto.randomUUID()).get(action)!
  const load = useCallback(() => {
    const wanted = new URLSearchParams(window.location.search).get('id') ?? ''
    api.GET('/v1/studio/projects/{id}/account', { cache: 'no-store', params: { path: { id: wanted } } }).then(r => {
      setId(wanted)
      if (r.data) setData(r.data)
      else { setData(undefined); say(r.response.status === 401 ? 'signin' : 'missing') }
    }).catch(() => say('offline'))
  }, [])
  useEffect(() => { load() }, [load])
  const online = useProjectSignals(data && data.role !== 'finance' ? id : '', load)

  async function run(work: (headers: Record<string, string>) => Promise<{ data?: unknown; error?: unknown }>, done?: () => void) {
    setBusy(true); say('')
    try {
      const r = await work(await eligibilityHeaders())
      if (r.data) { setData(r.data as Account); keys.current.clear(); done?.() }
      else { say(problem(r.error)); load() }
    } catch { say('offline') } finally { setBusy(false) }
  }
  const fields = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
  }
  function act(payment: string, action: string, amount?: number, note?: string) {
    void run(headers => api.POST('/v1/studio/projects/{id}/payments/{payment}', { headers, params: { path: { id, payment } }, body: { key: key(payment + action + (amount ?? '')), action, amount: amount ?? null, note: note ?? null } }))
  }

  const role = data?.role ?? ''
  const client = role === 'client'
  const team = ['lead', 'manager', 'developer'].includes(role)
  const settles = role === 'lead' || role === 'finance'
  const bills = settles || role === 'manager'
  const paymentState = (value: string) => ({ unpaid: t('Unpaid', 'অপরিশোধিত'), 'part-paid': t('Partly paid', 'আংশিক পরিশোধিত'), paid: t('Paid', 'পরিশোধিত'), refunded: t('Refunded', 'ফেরত দেওয়া'), disputed: t('Disputed', 'বিরোধপূর্ণ'), pending: t('Waiting for payment', 'পরিশোধের অপেক্ষায়'), failed: t('Failed', 'ব্যর্থ'), cancelled: t('Cancelled', 'বাতিল'), chargeback: t('Charged back', 'চার্জব্যাক'), requested: t('Requested', 'অনুরোধ করা'), processing: t('Processing', 'প্রক্রিয়াধীন') } as Record<string, string>)[value] ?? value
  const item = (value: string) => ({ repository: t('Repository access', 'রিপোজিটরি অ্যাক্সেস'), hosting: t('Hosting transfer', 'হোস্টিং হস্তান্তর'), documentation: t('Documentation', 'নথিপত্র'), training: t('Training', 'প্রশিক্ষণ'), support: t('Support period', 'সাপোর্টের মেয়াদ') } as Record<string, string>)[value] ?? value
  const itemState = (value: string) => ({ pending: t('Not yet delivered', 'এখনও দেওয়া হয়নি'), delivered: t('Delivered, waiting for client check', 'দেওয়া হয়েছে, যাচাই বাকি'), confirmed: t('Confirmed by the client', 'গ্রাহক নিশ্চিত করেছেন'), 'not-applicable': t('Not applicable', 'প্রযোজ্য নয়') } as Record<string, string>)[value] ?? value

  return <section className="automation">
    <title>{t('Project billing and handover', 'বিল ও হস্তান্তর') + ' | LogicMaple'}</title>
    <nav className="row"><a href="/me/projects">{t('My projects', 'আমার প্রজেক্ট')}</a>{id && role !== 'finance' && <a href={'/me/projects/workspace?id=' + id}>{t('Workspace', 'ওয়ার্কস্পেস')}</a>}{settles && <a href="/admin/studio/finance">{t('Reconciliation', 'হিসাব মিলান')}</a>}</nav>
    <p role="status">{message === 'signin' ? <a href="/auth/sign-in">{t('Sign in to see billing', 'সাইন ইন করুন')}</a>
      : message === 'missing' ? t('This project is not available to you.', 'এই প্রজেক্ট আপনার জন্য নেই।') : message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    {!data ? !message && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      <h1>{t('Billing and handover', 'বিল ও হস্তান্তর')}: {data.title}</h1>
      <p>{data.reference}{role !== 'finance' && <> · {online ? t('Live updates on', 'লাইভ আপডেট চালু') : t('Live updates off. Reload to refresh.', 'লাইভ আপডেট বন্ধ।')}</>}</p>
      {data.closed && <p role="note">{t('Closed', 'বন্ধ')} {new Date(data.closed).toLocaleDateString()}{data.closeNote && ' · ' + data.closeNote}{data.purged && ' · ' + t('Stored files and messages were deleted under the retention period.', 'সংরক্ষণ মেয়াদ শেষে ফাইল ও বার্তা মুছে ফেলা হয়েছে।')}</p>}

      {(client || bills) && <><h2>{t('Invoices', 'ইনভয়েস')}</h2>
        {data.gateway === 'disabled' && <p role="note">{t('Online payment is not available yet.', 'অনলাইন পেমেন্ট এখনও চালু নেই।')}</p>}
        {(data.gateway === 'simulator' || data.gateway === 'ssl-sandbox') && <p role="note">{t('Test payments only. No real money moves.', 'শুধু পরীক্ষামূলক পেমেন্ট। আসল টাকা লেনদেন হয় না।')}</p>}
        {!data.invoices.length && <p>{t('No invoices yet.', 'এখনও কোনো ইনভয়েস নেই।')}</p>}
        {data.invoices.map(x => <article className="tool-card" key={x.id}>
          <h3>{x.number} · {x.title}</h3>
          <p><strong>{paymentState(x.state)}</strong>{x.overdue && <strong> · {t('Overdue', 'বিলম্বিত')}</strong>} · {t('Total', 'মোট')} {money(data.currency, x.total)} ({t('tax', 'কর')} {money(data.currency, x.tax)}) · {t('Due', 'তারিখ')} {x.due} · {t('Paid', 'পরিশোধিত')} {money(data.currency, x.paid)} · {t('Outstanding', 'বাকি')} {money(data.currency, x.outstanding)}
            {Number(x.refunded) > 0 && <> · {t('Refunded', 'ফেরত')} {money(data.currency, x.refunded)}</>}{Number(x.credit) > 0 && <> · {t('Credit', 'জমা')} {money(data.currency, x.credit)}</>}</p>
          {!!x.payments.length && <ul>{x.payments.map(p => <li key={p.id}>
            {money(data.currency, p.amount)} · {paymentState(p.state)} · {new Date(p.created).toLocaleString()}
            {p.paid && <> · <a href={'/me/projects/receipt?id=' + data.id + '&payment=' + p.id}>{t('Receipt', 'রসিদ')}</a></>}
            {p.refunds.map(r => <span key={r.id}> · {t('Refund', 'ফেরত')} {money(data.currency, r.amount)} {paymentState(r.state)}: {r.reason}</span>)}
            {p.state === 'pending' && client && <span className="row">
              {p.redirect && <a href={p.redirect}>{t('Continue to the payment page', 'পেমেন্ট পেজে যান')}</a>}
              {data.gateway === 'simulator' && <><button type="button" disabled={busy} onClick={() => act(p.id, 'success')}>{t('Simulate success', 'সফল')}</button><button type="button" disabled={busy} onClick={() => act(p.id, 'failure')}>{t('Simulate failure', 'ব্যর্থ')}</button></>}
              <button type="button" disabled={busy} onClick={() => act(p.id, 'abandon')}>{t('Abandon attempt', 'বাতিল করুন')}</button></span>}
            {(client || settles) && (p.state === 'pending' || p.refunds.some(r => r.state === 'requested' || r.state === 'processing')) && <button type="button" disabled={busy} onClick={() => { keys.current.delete(p.id + 'check'); act(p.id, 'check') }}>{t('Check with provider', 'যাচাই করুন')}</button>}
            {settles && (p.state === 'paid' || p.state === 'disputed') && <details><summary>{t('Refund or dispute', 'ফেরত বা বিরোধ')}</summary><form className="tool-filter" onSubmit={e => { const f = fields(e); act(p.id, String(f.get('action')), f.get('action') === 'refund' && f.get('amount') ? Number(f.get('amount')) : undefined, String(f.get('note'))) }}>
              <label>{t('Reason', 'কারণ')}<input name="note" required maxLength={500} /></label>
              {p.state === 'paid' ? <><label>{t('Refund amount (empty for the rest)', 'ফেরতের পরিমাণ')}<input name="amount" type="number" min="0.01" step="0.01" /></label>
                <button name="action" value="refund" disabled={busy}>{t('Refund', 'ফেরত দিন')}</button><button name="action" value="dispute" disabled={busy}>{t('Mark disputed', 'বিরোধ চিহ্নিত')}</button></>
                : <><button name="action" value="won" disabled={busy}>{t('Dispute won', 'বিরোধে জয়')}</button><button name="action" value="lost" disabled={busy}>{t('Dispute lost', 'বিরোধে পরাজয়')}</button></>}
            </form></details>}
          </li>)}</ul>}
          {client && Number(x.outstanding) > 0 && !x.payments.some(p => p.state === 'pending') && data.gateway !== 'disabled' && <form className="tool-filter" key={String(x.outstanding)} onSubmit={e => { const f = fields(e); const amount = Number(f.get('amount'))
            void run(headers => api.POST('/v1/studio/projects/{id}/invoices/{invoice}/payments', { headers, params: { path: { id, invoice: x.id } }, body: { key: key(x.id + amount), amount } })) }}>
            <label>{t('Amount to pay now', 'এখন যত পরিশোধ করবেন')} ({data.currency})<input name="amount" type="number" min="0.01" max={Number(x.outstanding)} step="0.01" required defaultValue={String(x.outstanding)} /></label>
            <button disabled={busy}>{t('Pay', 'পরিশোধ করুন')}</button></form>}
        </article>)}
        {!!data.ready.length && <><h3>{t('Ready to invoice', 'ইনভয়েসের জন্য প্রস্তুত')}</h3><ul>{data.ready.map(x => <li key={x.milestone}>{x.title} · {money(data.currency, x.total)} · {t('due', 'তারিখ')} {x.due} <button type="button" disabled={busy} onClick={() => void run(headers => api.POST('/v1/studio/projects/{id}/invoices', { headers, params: { path: { id } }, body: { milestone: x.milestone } }))}>{t('Issue invoice', 'ইনভয়েস দিন')}</button></li>)}</ul></>}
        {!!data.history.length && <details><summary>{t('Payment and dispute history', 'পেমেন্ট ও বিরোধের ইতিহাস')}</summary><ol>{data.history.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString()} · {x.kind} · {money(data.currency, x.amount)}{x.note && ' · ' + x.note}</li>)}</ol></details>}
      </>}

      {role !== 'finance' && <><h2>{t('Handover checklist', 'হস্তান্তর তালিকা')}</h2>
        <p>{t('Version', 'সংস্করণ')} {data.handoverVersion}{data.handoverAfterPayment && ' · ' + t('As agreed, repository and hosting are handed over after full payment.', 'চুক্তি অনুযায়ী পূর্ণ পরিশোধের পর রিপোজিটরি ও হোস্টিং দেওয়া হবে।')}
          {data.supportStarts && ' · ' + t('Support', 'সাপোর্ট') + ' ' + data.supportStarts + ' – ' + data.supportEnds}</p>
        {data.handover.map(h => <article className="tool-card" key={h.key}>
          <h3>{item(h.key)}</h3><p>{itemState(h.state)}{h.note && ' · ' + h.note}</p>
          {!data.closed && (team || client && h.state === 'delivered') && <form className="tool-filter" key={data.handoverVersion} onSubmit={e => { const f = fields(e)
            void run(headers => api.POST('/v1/studio/projects/{id}/handover/{item}', { headers, params: { path: { id, item: h.key } }, body: { version: Number(data.handoverVersion), state: String(f.get('state')), note: String(f.get('note') ?? '') || null, supportStarts: String(f.get('from') ?? '') || null, supportEnds: String(f.get('until') ?? '') || null } })) }}>
            <label>{t('Note (no passwords or keys)', 'নোট (পাসওয়ার্ড নয়)')}<input name="note" maxLength={1000} /></label>
            {team && h.key === 'support' && <><label>{t('Support starts', 'শুরু')}<input name="from" type="date" defaultValue={data.supportStarts ?? ''} /></label><label>{t('Support ends', 'শেষ')}<input name="until" type="date" defaultValue={data.supportEnds ?? ''} /></label></>}
            {team ? <><button name="state" value="delivered" disabled={busy}>{t('Mark delivered', 'দেওয়া হয়েছে')}</button><button name="state" value="not-applicable" disabled={busy}>{t('Not applicable', 'প্রযোজ্য নয়')}</button><button name="state" value="pending" disabled={busy}>{t('Reset', 'রিসেট')}</button></>
              : <><button name="state" value="confirmed" disabled={busy}>{t('I have received this', 'আমি পেয়েছি')}</button><button name="state" value="not-received" disabled={busy}>{t('Not received', 'পাইনি')}</button></>}
          </form>}
        </article>)}

        <h2>{t('Outstanding issues', 'অমীমাংসিত সমস্যা')}</h2>
        {!data.issues.length && <p>{t('No issues recorded.', 'কোনো সমস্যা নেই।')}</p>}
        <ul>{data.issues.map(x => <li key={x.id}><strong>{x.state === 'open' ? t('Open', 'খোলা') : t('Resolved', 'সমাধান')}</strong> · {x.title}{x.resolution && ' · ' + x.resolution}
          {(x.state === 'open' ? team : client) && <form className="row" onSubmit={e => { const f = fields(e)
            void run(headers => api.POST('/v1/studio/projects/{id}/issues/{issue}', { headers, params: { path: { id, issue: x.id } }, body: { action: x.state === 'open' ? 'resolve' : 'reopen', note: String(f.get('note')) } })) }}>
            <label>{t('Note', 'নোট')} <input name="note" required maxLength={1000} /></label><button disabled={busy}>{x.state === 'open' ? t('Resolve', 'সমাধান') : t('Reopen', 'আবার খুলুন')}</button></form>}</li>)}</ul>
        {(client || team) && <form className="tool-filter" onSubmit={e => { const f = fields(e); const form = e.currentTarget; const title = String(f.get('title'))
          void run(headers => api.POST('/v1/studio/projects/{id}/issues', { headers, params: { path: { id } }, body: { id: key('issue' + title), title } }), () => form.reset()) }}>
          <label>{t('New issue', 'নতুন সমস্যা')}<input name="title" required maxLength={300} /></label><button disabled={busy}>{t('Record issue', 'লিপিবদ্ধ করুন')}</button></form>}

        <h2>{t('Acceptance record', 'গ্রহণের রেকর্ড')}</h2>
        {!data.accepted.length && <p>{t('Nothing accepted yet.', 'এখনও কিছু গৃহীত হয়নি।')}</p>}
        <ul>{data.accepted.map((x, i) => <li key={i}><strong>{x.subject}</strong> · {t('version', 'সংস্করণ')} {x.version} · {new Date(x.at).toLocaleString()}{x.note && ' · ' + x.note}
          {!!x.items.length && <><br />{x.items.map(v => v.replace(/ [0-9a-f]{64}$/, '')).join(', ')}</>}
          {!!x.openIssues.length && <><br />{t('Open at acceptance', 'গ্রহণের সময় খোলা')}: {x.openIssues.join('; ')}</>}</li>)}</ul>
        {client && data.ready2Accept && <form className="tool-filter" key={data.handoverVersion} onSubmit={e => { const f = fields(e)
          void run(headers => api.POST('/v1/studio/projects/{id}/acceptance', { headers, params: { path: { id } }, body: { version: Number(data.handoverVersion), confirm: f.has('confirm'), note: String(f.get('note') ?? '') || null } })) }}>
          <label>{t('Note', 'নোট')}<input name="note" maxLength={1000} /></label>
          <label className="row"><input type="checkbox" name="confirm" required /> <span>{t('I accept this version of the handover. Open issues stay recorded.', 'আমি এই সংস্করণের হস্তান্তর গ্রহণ করছি। খোলা সমস্যা লিপিবদ্ধ থাকবে।')}</span></label>
          <button disabled={busy}>{t('Accept handover', 'হস্তান্তর গ্রহণ')}</button></form>}
        {(role === 'lead' || role === 'manager') && !data.closed && <details><summary>{t('Close the project', 'প্রজেক্ট বন্ধ করুন')}</summary><form className="tool-filter" onSubmit={e => { const f = fields(e)
          void run(headers => api.POST('/v1/studio/projects/{id}/close', { headers, params: { path: { id } }, body: { confirm: f.has('confirm'), note: String(f.get('note') ?? '') || null } })) }}>
          <label>{t('Reason, required without an accepted handover', 'কারণ')}<input name="note" maxLength={1000} /></label>
          <label className="row"><input type="checkbox" name="confirm" required /> <span>{t('Stop delivery work on this project.', 'এই প্রজেক্টের কাজ বন্ধ করুন।')}</span></label>
          <button disabled={busy}>{t('Close project', 'বন্ধ করুন')}</button></form></details>}
      </>}
    </>}
  </section>
}
