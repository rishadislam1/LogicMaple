'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import { api } from './actions'
import './quality.css'

type Schema = components['schemas']
type Mutation = (headers: { 'X-CSRF': string }, note: string) => Promise<{ response: Response }>
const states: Record<string, [string, string]> = {
  waiting: ['Waiting for first check', 'প্রথম যাচাইয়ের অপেক্ষায়'],
  healthy: ['Healthy', 'স্বাভাবিক'],
  'change-review': ['Changes queued for review', 'পরিবর্তন পর্যালোচনার অপেক্ষায়'],
  retry: ['Retry scheduled', 'আবার চেষ্টা করার সময় নির্ধারিত'],
  held: ['Publication paused', 'প্রকাশ স্থগিত'],
  recoverable: ['Recovery confirmed. Reviewer action required.', 'উৎস আবার স্বাভাবিক। পর্যালোচকের সিদ্ধান্ত প্রয়োজন।'],
  released: ['Hold lifted', 'স্থগিতাদেশ তুলে নেওয়া হয়েছে'],
}

export default function DataQuality({ bn }: { bn: boolean }) {
  const t = (en: string, bangla: string) => bn ? bangla : en
  const [data, setData] = useState<Schema['QualityPage']>()
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [error, setError] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const state = (value: string) => states[value] ? t(...states[value]) : value
  const number = (value?: string | number | null) => value == null ? '—' : Number(value).toLocaleString(bn ? 'bn' : 'en')
  const time = (value?: string | null) => value ? <time dateTime={value}>{
    new Intl.DateTimeFormat(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value))
  } UTC</time> : '—'

  useEffect(() => {
    const controller = new AbortController()
    api.GET('/v1/data-quality', { signal: controller.signal, params: { query: { page } } })
      .then(({ data, response }) => {
        if (!controller.signal.aborted) { setData(data); setError(data ? 0 : response.status) }
      }).catch(() => { if (!controller.signal.aborted) setError(503) })
    return () => controller.abort()
  }, [page, reload])

  async function send(event: FormEvent<HTMLFormElement>, run: Mutation) {
    event.preventDefault()
    if (busy) return
    const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
    if (!note) { setMessage(t('Enter a decision note.', 'সিদ্ধান্তের কারণ লিখুন।')); return }
    setBusy(true)
    setMessage('')
    try {
      const { data: csrf } = await api.GET('/v1/auth/csrf')
      if (!csrf) throw Error('csrf')
      const { response } = await run({ 'X-CSRF': csrf.token }, note)
      if (response.ok) {
        setMessage(t('Decision saved.', 'সিদ্ধান্ত সংরক্ষিত হয়েছে।'))
        setReload(value => value + 1)
      } else if (response.status === 409) {
        setMessage(t('The record changed or recovery is still pending.', 'রেকর্ড বদলেছে বা পুনরুদ্ধার এখনও বাকি।'))
        setReload(value => value + 1)
      } else setMessage(t('The decision was rejected.', 'সিদ্ধান্ত প্রত্যাখ্যাত হয়েছে।'))
    } catch { setMessage(t('Connection failed. Try again.', 'সংযোগ ব্যর্থ। আবার চেষ্টা করুন।')) }
    finally { setBusy(false) }
  }

  if (error) return <div role="alert">{error === 401 ? <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a> :
    error === 403 ? t('Access denied. Check your role and MFA.', 'অনুমতি নেই। ভূমিকা ও এমএফএ দেখুন।') :
    <button onClick={() => { setError(0); setReload(value => value + 1) }}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}</div>
  if (!data) return <p role="status">{t('Loading data quality…', 'তথ্যের মান লোড হচ্ছে…')}</p>

  return <div className="data-quality" aria-busy={busy}>
    <p role="status">{busy ? t('Saving…', 'সংরক্ষণ চলছে…') : message}</p>
    <a href="/admin/data/reconciliation">{t('Open the approval queue', 'অনুমোদনের তালিকা খুলুন')}</a>
    <section aria-labelledby="health-title">
      <h2 id="health-title">{t('Source health', 'উৎসের অবস্থা')}</h2>
      {data.sources.length === 0 && <p>{t('No refresh checks have run yet.', 'এখনও কোনো পুনর্যাচাই হয়নি।')}</p>}
      {data.sources.map(source => <article key={`${source.sourceId}-${source.category}-${source.cycle}`} data-held={source.held}>
        <h3>{source.name} <small>{source.country} · {source.category} · {number(source.cycle)}</small></h3>
        <p><strong>{state(source.status)}</strong> · {source.scheduled ? t('Scheduled', 'সময় নির্ধারিত') : t('Schedule inactive', 'সময়সূচি নিষ্ক্রিয়')}</p>
        {source.held && <p>{t('Previously verified records remain available while the source is checked.', 'উৎস যাচাই চলাকালে আগে যাচাই করা রেকর্ড দেখা যাবে।')}</p>}
        <dl>
          <div><dt>{t('Last good count', 'শেষ নির্ভরযোগ্য সংখ্যা')}</dt><dd>{number(source.lastGoodCount)}</dd></div>
          <div><dt>{t('Observed count', 'সর্বশেষ গণনা')}</dt><dd>{number(source.observedCount)}</dd></div>
          <div><dt>{t('Last successful check', 'শেষ সফল যাচাই')}</dt><dd>{time(source.lastGoodAt)}</dd></div>
          <div><dt>{t('Next check', 'পরবর্তী যাচাই')}</dt><dd>{source.scheduled ? time(source.nextCheck) : '—'}</dd></div>
        </dl>
        <a href={'/admin/data/rights?country=' + source.country}>{t('Review source rights', 'উৎসের অনুমতি দেখুন')}</a>
        {data.canReview && source.held && source.recoverable && <form onSubmit={event => void send(event, (headers, note) =>
          api.POST('/v1/data-quality/{source}/{category}/{cycle}/release', {
            headers, params: { path: { source: source.sourceId, category: source.category, cycle: Number(source.cycle) } },
            body: { note, version: source.version },
          }))}>
          <label>{t('Recovery decision note', 'পুনরুদ্ধারের সিদ্ধান্ত')}<textarea name="note" required rows={2} maxLength={500} /></label>
          <button disabled={busy}>{t('Lift publication hold', 'প্রকাশের স্থগিতাদেশ তুলুন')}</button>
        </form>}
      </article>)}
    </section>
    <section aria-labelledby="quality-history-title">
      <h2 id="quality-history-title">{t('Check and incident history', 'যাচাই ও ঘটনার ইতিহাস')}</h2>
      {data.history.length === 0 ? <p>{t('No check history yet.', 'এখনও যাচাইয়ের ইতিহাস নেই।')}</p> :
        <ul>{data.history.map(item => <li key={item.id}>
          <strong>{state(item.status)}</strong> · {item.category} · {time(item.at)}
          {item.reason && <span> · {item.reason}</span>}
          {item.records != null && <p>{t('Observed', 'গণনা')} {number(item.records)} · {t('Previous', 'আগের')} {number(item.previousRecords)} · {t('Missing', 'অনুপস্থিত')} {number(item.missing)}</p>}
          {item.note && <p>{item.note}</p>}
        </li>)}</ul>}
    </section>
    <section aria-labelledby="reports-title">
      <h2 id="reports-title">{t('Reported errors', 'জানানো ত্রুটি')}</h2>
      {data.reports.length === 0 && <p>{t('No public reports yet.', 'এখনও কোনো ত্রুটির প্রতিবেদন নেই।')}</p>}
      {data.reports.map(report => <article key={report.id}>
        <h3>{report.area} · {time(report.at)}</h3>
        <p>{report.description}</p>
        <p><a href={'/programmes/' + report.programmeId + '/evidence'}>{t('View public programme', 'প্রকাশিত প্রোগ্রাম দেখুন')}</a>{' · '}
          <a href={'/admin/admissions/programmes?id=' + report.programmeId}>{t('Open programme editor', 'প্রোগ্রাম সম্পাদক খুলুন')}</a></p>
        {report.resolvedAt ? <p>{t('Resolved', 'সমাধান হয়েছে')} · {time(report.resolvedAt)} · {report.resolution}</p> : data.canReview &&
          <form onSubmit={event => void send(event, (headers, note) => api.POST('/v1/data-quality/reports/{id}/resolve', {
            headers, params: { path: { id: report.id } }, body: { note },
          }))}>
            <label>{t('Correction or dismissal reason', 'সংশোধন বা বাতিলের কারণ')}<textarea name="note" required rows={2} maxLength={500} /></label>
            <button disabled={busy}>{t('Resolve report', 'প্রতিবেদন সমাধান করুন')}</button>
          </form>}
      </article>)}
    </section>
    <div className="quality-pagination">
      {page > 0 && <button onClick={() => { setData(undefined); setPage(page - 1) }}>{t('Previous page', 'আগের পৃষ্ঠা')}</button>}
      {(data.moreSources || data.moreHistory || data.moreReports) && <button onClick={() => { setData(undefined); setPage(page + 1) }}>{t('Next page', 'পরের পৃষ্ঠা')}</button>}
    </div>
  </div>
}
