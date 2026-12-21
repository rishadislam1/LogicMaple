'use client'

import { useEffect, useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import { api } from './actions'
import './reconciliation.css'

type Schema = components['schemas']
type T = (english: string, bangla: string) => string
type Submit = (headers: Record<string, string>) => Promise<{ response: Response; error?: unknown }>
const categories = ['programmes', 'institutions', 'admissions', 'fees', 'scholarships', 'visa', 'deadlines', 'language', 'fx']
const states: Record<string, [string, string]> = {
  pending: ['Awaiting identity review', 'পরিচয় যাচাইয়ের অপেক্ষায়'],
  resolved: ['Ready for approval', 'অনুমোদনের জন্য প্রস্তুত'],
  approved: ['Approved', 'অনুমোদিত'],
  'rolled-back': ['Rolled back', 'ফিরিয়ে নেওয়া হয়েছে'],
}
const reasons: Record<string, [string, string]> = {
  'review-conflict': ['Confirm the conflicting values after reading the evidence.', 'প্রমাণ পড়ে বিরোধপূর্ণ মান নিশ্চিত করুন।'],
  'target-changed': ['Accepted values changed. Reload the review before deciding.', 'গৃহীত মান বদলেছে। সিদ্ধান্তের আগে আবার লোড করুন।'],
  'review-changed': ['This review changed. Reload it to see the latest decision.', 'পর্যালোচনা বদলেছে। সর্বশেষ সিদ্ধান্ত দেখতে আবার লোড করুন।'],
  'rollback-stale': ['A later decision changed this record. This rollback would undo newer work.', 'পরের একটি সিদ্ধান্ত রেকর্ডটি বদলেছে। ফেরত নিলে নতুন কাজ মুছে যাবে।'],
  'snapshot-unavailable': ['This page has no usable retained snapshot.', 'এই পৃষ্ঠার সংরক্ষিত স্ন্যাপশট পাওয়া যায়নি।'],
  'extraction-not-permitted': ['The source revision does not permit these fields, language, cycle, or method.', 'উৎসটি এই ক্ষেত্র, ভাষা, শিক্ষাবর্ষ বা পদ্ধতির অনুমতি দেয় না।'],
  'extraction-rights-changed': ['The source permission changed. Check the source rights.', 'উৎসের অনুমতি বদলেছে। উৎসের অনুমতি দেখুন।'],
  'ocr-unavailable': ['The local OCR service is unavailable.', 'লোকাল ওসিআর সেবা পাওয়া যাচ্ছে না।'],
  'schema-unavailable': ['The local schema extraction service is unavailable.', 'লোকাল স্কিমা সেবা পাওয়া যাচ্ছে না।'],
  'no-usable-evidence': ['No mapped values can be approved from this evidence.', 'এই প্রমাণ থেকে কোনো মান অনুমোদন করা যাচ্ছে না।'],
  'independent-reviewer-required': ['Another reviewer must approve this import.', 'অন্য একজন পর্যালোচককে এই আমদানি অনুমোদন করতে হবে।'],
  'quality-hold': ['Publication is paused. Check source health before approving.', 'প্রকাশ স্থগিত। অনুমোদনের আগে উৎসের অবস্থা দেখুন।'],
}

function Stage({ t, busy, send, staged }: { t: T; busy: boolean; send: (fn: Submit) => Promise<boolean>; staged: (id: string, replay: boolean) => void }) {
  const [mappings, setMappings] = useState([1])
  const [next, setNext] = useState(2)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const get = (key: string) => String(form.get(key) ?? '').trim()
    const body: Schema['ExtractRequest'] = {
      run: get('run'), page: Number(get('page')), locale: get('locale'), category: get('category'), cycle: Number(get('cycle')),
      subjectKind: get('kind'), method: get('method'), nameColumn: get('name'), idColumn: get('id') || null,
      campusColumn: get('campus') || null, statusColumn: get('status') || null,
      fields: mappings.map(i => ({
        column: get('column-' + i), field: get('field-' + i), kind: get('type-' + i),
        currency: get('currency-' + i).toUpperCase() || null, zone: get('zone-' + i) || null,
      })),
    }
    void send(async headers => {
      const result = await api.POST('/v1/extraction/reviews', { headers, body })
      if (result.data?.reviews[0]) staged(result.data.reviews[0], result.data.replay)
      return result
    })
  }
  return <details className="review-panel">
    <summary>{t('Stage a snapshot', 'স্ন্যাপশট প্রস্তুত করুন')}</summary>
    <form onSubmit={submit}>
      <p>{t('Use the acquisition run ID and its retained page position. Map columns to fields approved in Source rights.', 'সংগ্রহের রান আইডি এবং সংরক্ষিত পৃষ্ঠার অবস্থান দিন। উৎসের অনুমতিতে অনুমোদিত ক্ষেত্রের সঙ্গে কলাম মেলান।')}</p>
      <div className="review-form">
        <label>{t('Acquisition run ID', 'সংগ্রহের রান আইডি')}<input name="run" pattern="[0-9a-fA-F\-]{36}" required /></label>
        <label>{t('Page position', 'পৃষ্ঠার অবস্থান')}<input name="page" type="number" min={0} required defaultValue={0} /></label>
        <label>{t('Source locale', 'উৎসের লোকেল')}<input name="locale" required maxLength={20} defaultValue="en-GB" /></label>
        <label>{t('Academic cycle', 'শিক্ষাবর্ষ')}<input name="cycle" type="number" min={2000} max={2100} required /></label>
        <label>{t('Category', 'বিভাগ')}<select name="category">{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <label>{t('Record type', 'রেকর্ডের ধরন')}<select name="kind"><option value="programme">{t('Programme', 'প্রোগ্রাম')}</option>
          <option value="institution">{t('Institution', 'প্রতিষ্ঠান')}</option></select></label>
        <label>{t('Extraction method', 'নিষ্কাশন পদ্ধতি')}<select name="method">
          <option value="deterministic">{t('Deterministic', 'নিয়মভিত্তিক')}</option><option value="ocr">OCR · PNG</option>
          <option value="schema">{t('Local schema extraction', 'লোকাল স্কিমা নিষ্কাশন')}</option></select></label>
        <label>{t('Name column', 'নামের কলাম')}<input name="name" required maxLength={64} defaultValue="name" /></label>
        <label>{t('Stable ID column', 'স্থায়ী আইডির কলাম')}<input name="id" maxLength={64} /></label>
        <label>{t('Campus column', 'ক্যাম্পাসের কলাম')}<input name="campus" maxLength={64} /></label>
        <label>{t('Status column', 'অবস্থার কলাম')}<input name="status" maxLength={64} /></label>
      </div>
      {mappings.map((i, index) => <fieldset className="review-form" key={i}>
        <legend>{t('Field mapping', 'ক্ষেত্রের মানচিত্র')} {index + 1}</legend>
        <label>{t('Source column', 'উৎসের কলাম')}<input name={'column-' + i} maxLength={64} required /></label>
        <label>{t('Approved field', 'অনুমোদিত ক্ষেত্র')}<input name={'field-' + i} maxLength={64} required /></label>
        <label>{t('Value type', 'মানের ধরন')}<select name={'type-' + i}>
          <option value="text">{t('Text', 'লেখা')}</option><option value="fee">{t('Fee', 'ফি')}</option>
          <option value="date">{t('Date or local cutoff', 'তারিখ বা স্থানীয় শেষ সময়')}</option>
          <option value="language">{t('Language', 'ভাষা')}</option><option value="condition">{t('Admission condition', 'ভর্তির শর্ত')}</option>
        </select></label>
        <label>{t('Fee currency (ISO code)', 'ফি মুদ্রা (ISO কোড)')}<input name={'currency-' + i} maxLength={3} placeholder="EUR" /></label>
        <label>{t('Cutoff time zone (IANA)', 'শেষ সময়ের টাইম জোন (IANA)')}<input name={'zone-' + i} maxLength={80} placeholder="Europe/Rome" /></label>
        {mappings.length > 1 && <button type="button" onClick={() => setMappings(items => items.filter(item => item !== i))}>{t('Remove field', 'ক্ষেত্র সরান')}</button>}
      </fieldset>)}
      <div className="review-buttons">
        <button type="button" disabled={mappings.length >= 32} onClick={() => { setMappings([...mappings, next]); setNext(next + 1) }}>
          {t('Add field', 'ক্ষেত্র যোগ করুন')}</button>
        <button disabled={busy} className="review-primary">{t('Extract proposals', 'প্রস্তাব বের করুন')}</button>
      </div>
    </form>
  </details>
}

function Detail({ detail, t, busy, send, reload }: {
  detail: Schema['ReviewDetail']; t: T; busy: boolean; send: (fn: Submit) => Promise<boolean>; reload: () => void
}) {
  const { review } = detail
  const canResolve = review.state === 'pending' || review.state === 'resolved'
  const canDecide = detail.canApprove && (canResolve || review.state === 'approved')
  const conflicts = detail.fields.some(field => detail.current.some(current =>
    current.field === field.field && !current.override && field.value != null && current.value !== field.value))
  const [match, setMatch] = useState(review.target ?? detail.matches[0]?.id ?? '')
  function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')
    if (!action) return
    const form = new FormData(event.currentTarget)
    void send(headers => api.POST('/v1/extraction/reviews/{id}/decisions', {
      params: { path: { id: review.id } }, headers,
      body: {
        action, version: review.version, targetVersion: detail.targetVersion ?? null, target: match || null,
        field: String(form.get('field') ?? '') || null, value: String(form.get('value') ?? '') || null,
        note: String(form.get('note') ?? ''), replaceOverride: form.has('replaceOverride'), acceptConflicts: form.has('acceptConflicts'),
      },
    })).then(saved => { if (saved) reload() })
  }
  return <article className="review-panel" aria-labelledby="review-title">
    <h2 id="review-title">{review.name}</h2>
    <p>{[review.destination, review.campus, review.category, review.cycle, (states[review.state] ? t(...states[review.state]) : review.state)].filter(Boolean).join(' · ')}</p>
    {detail.withdrawn && <p className="review-conflict">{t('Source explicitly withdrew this listing.', 'উৎস থেকে এই তালিকা প্রত্যাহার করা হয়েছে।')}</p>}
    <dl className="review-meta">
      <div><dt>{t('Source revision', 'উৎসের সংস্করণ')}</dt><dd>{review.sourceRevision}</dd></div>
      {detail.mappingVersion != null && <div><dt>{t('Connector mapping', 'সংযোগকারীর ম্যাপিং')}</dt><dd>{detail.mappingVersion}</dd></div>}
      {detail.attribution && <div><dt>{t('Attribution', 'কৃতিত্ব স্বীকার')}</dt><dd>{detail.attribution}</dd></div>}
      <div><dt>{t('Captured at', 'সংগ্রহের সময়')}</dt><dd><time dateTime={detail.capturedAt}>{detail.capturedAt}</time></dd></div>
      <div><dt>{t('Evidence', 'প্রমাণ')}</dt><dd><a href={detail.evidenceUrl} rel="noreferrer">{t('Open source', 'উৎস খুলুন')}</a></dd></div>
      <div><dt>SHA-256</dt><dd className="review-digest">{detail.digest}</dd></div>
    </dl>
    {detail.identity?.length > 0 && <details>
      <summary>{t('Identity and listing evidence', 'পরিচয় ও তালিকার প্রমাণ')}</summary>
      <dl className="review-meta">{detail.identity.map(item => <div key={item.field}>
        <dt>{item.field}</dt><dd>{item.original}</dd>
        <dd>{item.evidence.locator} · {item.evidence.start}–{Number(item.evidence.start) + Number(item.evidence.length)}</dd>
      </div>)}</dl>
    </details>}
    <section aria-label={t('Field comparison', 'ক্ষেত্রের তুলনা')}>
      {detail.fields.map(field => {
        const current = detail.current.find(value => value.field === field.field)
        const conflict = current?.value != null && field.value != null && current.value !== field.value
        return <div className="review-field" key={field.field}>
          <h3>{field.field}{conflict && <span className="review-conflict"> · {t('Conflict', 'বিরোধ')}</span>}</h3>
          <dl className="review-compare">
            <div><dt>{t('Accepted value', 'গৃহীত মান')}</dt><dd>{current?.value ?? '—'}</dd>
              {current?.override && <dd>{t('Protected reviewer override', 'পর্যালোচকের সুরক্ষিত মান')}</dd>}</div>
            <div><dt>{t('Proposed value', 'প্রস্তাবিত মান')}</dt><dd>{field.value ?? '—'}</dd>
              <dd>{field.confidence}% {t('confidence', 'নির্ভরযোগ্যতা')}{field.issue && ' · ' + field.issue}</dd></div>
          </dl>
          {field.original != null && <details>
            <summary>{t('Original wording and evidence span', 'মূল লেখা ও প্রমাণের অংশ')}</summary>
            <blockquote>{field.original}</blockquote>
            <p>{field.evidence.locator} · {field.evidence.start}–{Number(field.evidence.start) + Number(field.evidence.length)}</p>
          </details>}
        </div>
      })}
    </section>
    {canDecide && <form className="review-decision" onSubmit={decide}>
      {canResolve && detail.matches.length > 0 && <label>{t('Matching record', 'মিলে যাওয়া রেকর্ড')}
        <select value={match} onChange={event => setMatch(event.target.value)}>
          {detail.matches.map(option => <option value={option.id} key={option.id}>{option.name} · {option.campus || '—'} · {option.reason}</option>)}
        </select>
      </label>}
      {['resolved', 'approved'].includes(review.state) && !detail.withdrawn && <div className="review-form">
        <label>{t('Field to override', 'পরিবর্তনের ক্ষেত্র')}<select name="field">{detail.fields.map(field => <option key={field.field}>{field.field}</option>)}</select></label>
        <label>{t('Reviewer value', 'পর্যালোচকের মান')}<input name="value" maxLength={2000} /></label>
        <label className="check"><input type="checkbox" name="replaceOverride" />{t('Replace an existing protected override', 'বিদ্যমান সুরক্ষিত মান বদলান')}</label>
      </div>}
      {review.state === 'resolved' && conflicts && <label className="check"><input type="checkbox" name="acceptConflicts" />
        {t('Accept proposed values for unprotected conflicts', 'অসুরক্ষিত বিরোধে প্রস্তাবিত মান গ্রহণ করুন')}</label>}
      <label>{t('Decision reason', 'সিদ্ধান্তের কারণ')}<textarea name="note" required maxLength={500} rows={2} /></label>
      <div className="review-buttons">
        {canResolve && match && <button disabled={busy} value="merge">{t('Merge with match', 'মিলে যাওয়া রেকর্ডের সঙ্গে মিলান')}</button>}
        {canResolve && !detail.withdrawn && <button disabled={busy} value="split">{t('Keep as separate record', 'আলাদা রেকর্ড হিসেবে রাখুন')}</button>}
        {review.state === 'resolved' && <button disabled={busy} value="approve" className="review-primary">{t('Approve', 'অনুমোদন করুন')}</button>}
        {['resolved', 'approved'].includes(review.state) && !detail.withdrawn && <button disabled={busy} value="override">{t('Protect reviewer value', 'পর্যালোচকের মান সুরক্ষিত করুন')}</button>}
        {review.state === 'approved' && <button disabled={busy} value="rollback">{t('Roll back latest decision', 'শেষ সিদ্ধান্ত ফিরিয়ে নিন')}</button>}
      </div>
    </form>}
    <details className="review-history"><summary>{t('Decision history', 'সিদ্ধান্তের ইতিহাস')}</summary>
      <ol>{detail.history.map((event, i) => <li key={event.at + ':' + i}>
        <div><strong>{event.action}</strong> · <time dateTime={event.at}>{event.at}</time><br />
          {event.note}<br /><small>{event.actor}</small></div>
      </li>)}</ol>
    </details>
  </article>
}

export default function Reconciliation({ bn, country }: { bn: boolean; country?: string }) {
  const t: T = (en, bangla) => bn ? bangla : en
  const [page, setPage] = useState(0)
  const [queue, setQueue] = useState<Schema['ReviewPage']>()
  const [selected, select] = useState('')
  const [detail, setDetail] = useState<Schema['ReviewDetail']>()
  const [listError, failList] = useState(0)
  const [detailError, failDetail] = useState(0)
  const [busy, setBusy] = useState(false)
  const [message, say] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [bulk, setBulk] = useState<{ item: Schema['BulkReviewItem']; name: string }[]>([])
  function reload() { failList(0); failDetail(0); setRefresh(value => value + 1) }

  useEffect(() => {
    const controller = new AbortController()
    api.GET('/v1/extraction/reviews', { params: { query: { page, country } }, signal: controller.signal })
      .then(({ data, response }) => { if (!controller.signal.aborted) { setQueue(data); failList(data ? 0 : response.status) } })
      .catch(() => { if (!controller.signal.aborted) failList(503) })
    return () => controller.abort()
  }, [page, refresh, country])
  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    api.GET('/v1/extraction/reviews/{id}', { params: { path: { id: selected } }, signal: controller.signal })
      .then(({ data, response }) => { if (!controller.signal.aborted) { setDetail(data); failDetail(data ? 0 : response.status) } })
      .catch(() => { if (!controller.signal.aborted) failDetail(503) })
    return () => controller.abort()
  }, [selected, refresh])

  async function send(run: Submit) {
    if (busy) return false
    setBusy(true)
    say('')
    try {
      const { data } = await api.GET('/v1/auth/csrf')
      if (!data) throw Error('csrf')
      const { response, error } = await run({ 'X-CSRF': data.token })
      if (response.ok) {
        say(previous => previous || t('Change saved.', 'পরিবর্তন সংরক্ষিত হয়েছে।'))
        return true
      }
      const reason = (error as { reason?: string } | undefined)?.reason
      say(reason && reasons[reason] ? t(...reasons[reason]) :
        response.status === 403 ? t('Access denied. Check your role and source permissions.', 'অনুমতি নেই। ভূমিকা ও উৎসের অনুমতি দেখুন।') :
        t('Change rejected', 'পরিবর্তন প্রত্যাখ্যাত') + (reason ? ' · ' + reason : ''))
    } catch { say(t('Connection failed.', 'সংযোগ ব্যর্থ।')) }
    finally { setBusy(false) }
    return false
  }

  function open(id: string) { setDetail(undefined); failDetail(0); select(id) }
  async function approveBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const note = String(new FormData(event.currentTarget).get('note') ?? '').trim()
    await send(async headers => {
      const result = await api.POST('/v1/data-quality/bulk-review', { headers, body: { items: bulk.map(row => row.item), note } })
      if (result.data) {
        const passed = new Set(result.data.filter(item => item.status === 204).map(item => item.id))
        say(t(`${passed.size} approved. ${bulk.length - passed.size} still need individual review.`,
          `${passed.size}টি অনুমোদিত। ${bulk.length - passed.size}টি আলাদাভাবে পর্যালোচনা করুন।`))
        setBulk([])
        reload()
      }
      return result
    })
  }
  function error(status: number) {
    return <div role="alert">{status === 401 ? <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a> :
      status === 403 ? t('Access denied or source rights changed.', 'অনুমতি নেই বা উৎসের অনুমতি বদলেছে।') :
      <button onClick={reload}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}</div>
  }
  return <section className="reconciliation" aria-busy={busy}>
    {country && <p>{t('Country filter', 'দেশের ফিল্টার')} · {country} · <a href="/admin/data/reconciliation">{t('Show all countries', 'সব দেশ দেখুন')}</a></p>}
    <p role="status">{busy ? t('Saving…', 'সংরক্ষণ চলছে…') : message}</p>
    {listError ? error(listError) : !queue ? <p>{t('Loading reviews…', 'পর্যালোচনা লোড হচ্ছে…')}</p> : <>
      {queue.canStage && <Stage t={t} busy={busy} send={send} staged={(id, replay) => {
        if (selected !== id) open(id)
        if (replay) say(t('Existing reviews reused.', 'বিদ্যমান পর্যালোচনা পুনরায় ব্যবহার করা হয়েছে।'))
        reload()
      }} />}
      {queue.canApprove && bulk.length > 0 && <section className="review-panel" aria-labelledby="bulk-title">
        <h2 id="bulk-title">{t('Batch approval', 'একসঙ্গে অনুমোদন')}</h2>
        <ul>{bulk.map(row => <li key={row.item.id}>{row.name}{' '}
          <button type="button" disabled={busy} onClick={() => setBulk(items => items.filter(x => x.item.id !== row.item.id))}>
            {t('Remove from batch', 'তালিকা থেকে সরান')}</button></li>)}</ul>
        <form onSubmit={approveBatch}>
          <label>{t('Batch decision reason', 'সম্মিলিত সিদ্ধান্তের কারণ')}<textarea name="note" required rows={2} maxLength={500} /></label>
          <div className="review-buttons"><button disabled={busy} className="review-primary">{t('Approve selected records', 'নির্বাচিত রেকর্ড অনুমোদন করুন')}</button></div>
        </form>
      </section>}
      <div className="review-layout">
        <section className="review-panel" aria-labelledby="queue-title">
          <h2 id="queue-title">{t('Review queue', 'পর্যালোচনার তালিকা')}</h2>
          {queue.items.length === 0 ? <p>{t('No extraction proposals yet.', 'এখনও কোনো নিষ্কাশন প্রস্তাব নেই।')}</p> :
            <ul className="review-queue">{queue.items.map(row => <li key={row.id}>
              <button aria-pressed={selected === row.id} onClick={() => { if (selected !== row.id) open(row.id) }}>
                <strong>{row.name}</strong><span>{[row.destination, row.campus, row.cycle].filter(Boolean).join(' · ')}</span>
                <span>{states[row.state] ? t(...states[row.state]) : row.state}</span>
              </button>
            </li>)}</ul>}
          <div className="review-buttons">
            {page > 0 && <button onClick={() => setPage(page - 1)}>{t('Previous page', 'আগের পৃষ্ঠা')}</button>}
            {queue.more && <button onClick={() => setPage(page + 1)}>{t('Next page', 'পরের পৃষ্ঠা')}</button>}
          </div>
        </section>
        {detailError ? error(detailError) : detail?.review.id === selected ? <div>
          <Detail key={selected + ':' + detail.review.version} detail={detail} t={t} busy={busy} send={send} reload={reload} />
          {queue.canApprove && detail.review.state === 'resolved' && ['institutions', 'programmes'].includes(detail.review.category) && !detail.withdrawn &&
            <button type="button" disabled={busy || bulk.length >= 20 || bulk.some(row => row.item.id === selected)} onClick={() => setBulk(items => [...items, {
              name: detail.review.name,
              item: { id: detail.review.id, version: detail.review.version, targetVersion: detail.targetVersion ?? null },
            }])}>{t('Add reviewed record to batch', 'যাচাই করা রেকর্ড তালিকায় যোগ করুন')}</button>}
        </div> :
          selected && <p>{t('Loading evidence…', 'প্রমাণ লোড হচ্ছে…')}</p>}
      </div>
    </>}
  </section>
}
