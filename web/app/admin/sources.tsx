'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { components } from '../api/schema'
import { api } from './actions'

type Schemas = components['schemas']
type Page = Schemas['SourcePage']
type Detail = Schemas['SourceDetail']
type Terms = Schemas['SourceTerms']
type Coverage = Schemas['CoveragePage']
type T = (en: string, bn: string) => string

const states: Record<string, [string, string]> = {
  pending: ['Pending review', 'পর্যালোচনার অপেক্ষায়'], verified: ['Verified', 'যাচাইকৃত'], rejected: ['Rejected', 'প্রত্যাখ্যাত'],
  paused: ['Paused', 'স্থগিত'], revoked: ['Revoked', 'বাতিল'], expired: ['Review expired', 'যাচাইয়ের মেয়াদ শেষ'],
}
const coverageStates: Record<string, [string, string]> = {
  live: ['Live', 'সক্রিয়'], 'no-data': ['Verified, no data', 'যাচাইকৃত, তথ্য নেই'], unverified: ['Not verified', 'যাচাই হয়নি'],
  paused: ['Paused', 'স্থগিত'], revoked: ['Revoked', 'বাতিল'],
}
const categories = ['institutions', 'programmes', 'admissions', 'fees', 'scholarships', 'visa', 'deadlines', 'language', 'fx']
const methods = ['api', 'bulk-file', 'permitted-page', 'manual-import']
const actions: Record<string, [string, string]> = {
  submit: ['Submitted', 'জমা'], approve: ['Approve', 'অনুমোদন'], reject: ['Reject', 'প্রত্যাখ্যান'], pause: ['Pause', 'স্থগিত করুন'],
  resume: ['Resume', 'আবার চালু'], revoke: ['Revoke', 'বাতিল করুন'], schedule: ['Scheduled', 'সময় নির্ধারিত'], unschedule: ['Unscheduled', 'সময়সূচি বন্ধ'],
}
const reasons: Record<string, [string, string]> = {
  'unknown-permission': ['Permission is not verified.', 'অনুমতি যাচাই করা হয়নি।'],
  revoked: ['Permission was revoked.', 'অনুমতি বাতিল করা হয়েছে।'],
  paused: ['The source is paused.', 'উৎসটি স্থগিত।'],
  expired: ['The rights review has expired.', 'অনুমতি যাচাইয়ের মেয়াদ শেষ।'],
  'manual-only': ['Manual import sources cannot be scheduled.', 'হাতে আমদানির উৎসে সময়সূচি হয় না।'],
  'independent-reviewer-required': ['Another person must review your submission.', 'আপনার জমা অন্য কাউকে পর্যালোচনা করতে হবে।'],
  'source-not-verified': ['Verify the source before linking a field.', 'তথ্য যুক্ত করার আগে উৎস যাচাই করুন।'],
  'unknown-destination': ['Choose a destination in the Directory catalogue.', 'ডিরেক্টরি থেকে একটি গন্তব্য বেছে নিন।'],
  'institution-mismatch': ['The institution must belong to the source destination.', 'প্রতিষ্ঠানটি উৎসের গন্তব্যে থাকতে হবে।'],
  'programme-mismatch': ['Use the current published programme revision in this institution and academic cycle.', 'এই প্রতিষ্ঠান ও শিক্ষাবর্ষের বর্তমান প্রকাশিত সংস্করণ ব্যবহার করুন।'],
  'outside-field-scope': ['Field, category or cycle is outside the approved scope.', 'ক্ষেত্র, বিভাগ বা শিক্ষাবর্ষ অনুমোদিত সীমার বাইরে।'],
  'evidence-url-not-allowed': ['The evidence address is outside the allowlist.', 'প্রমাণের ঠিকানা অনুমোদিত তালিকার বাইরে।'],
  'duplicate-code': ['That source code already exists.', 'এই উৎস কোডটি আগে থেকেই আছে।'],
  stale: ['Someone changed this source. Reload and try again.', 'অন্য কেউ উৎসটি বদলেছেন। আবার লোড করুন।'],
  'note-required': ['Add a short reason.', 'সংক্ষেপে কারণ লিখুন।'],
}
const label = (map: Record<string, [string, string]>, key: string, bn: boolean) => map[key]?.[bn ? 1 : 0] ?? key

async function headers() {
  const { data } = await api.GET('/v1/auth/csrf')
  if (!data) throw Error('csrf')
  return { 'X-CSRF': data.token }
}
const list = (form: FormData, name: string, separator = /[\s,]+/) =>
  String(form.get(name) ?? '').split(separator).map(v => v.trim()).filter(Boolean)
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const terms = (form: FormData): Terms => ({
  licence: text(form, 'licence'), licenceUrl: text(form, 'licenceUrl'), attribution: text(form, 'attribution'),
  allowedUrls: list(form, 'allowedUrls'), requestsPerMinute: Number(form.get('rate')), concurrency: Number(form.get('concurrency')),
  method: text(form, 'method'), languages: list(form, 'languages'), fields: list(form, 'fields', /[,\n]+/),
  categories: form.getAll('categories').map(String), cycles: list(form, 'cycles').map(Number),
  refreshHours: Number(form.get('refresh')), evidenceUrl: text(form, 'evidenceUrl'), evidenceHash: text(form, 'evidenceHash').toLowerCase(),
  retainSnapshots: form.has('retainSnapshots'), allowBrowser: form.has('allowBrowser'),
  allowAiExtraction: form.has('allowAiExtraction'),
})

// Turns a mutation reply into a message. Returns true when the change was saved.
function useSend(bn: boolean) {
  const t: T = (en, bangla) => bn ? bangla : en
  const [message, say] = useState('')
  const [busy, wait] = useState(false)
  async function send(run: (h: Record<string, string>) => Promise<{ response: Response; error?: unknown }>) {
    if (busy) return false
    wait(true)
    say(t('Saving…', 'সংরক্ষণ চলছে…'))
    try {
      const { response, error } = await run(await headers())
      if (response.ok) { say(t('Change saved', 'সংরক্ষিত হয়েছে')); return true }
      const reason = (error as { reason?: string } | undefined)?.reason ?? ''
      say(reasons[reason] ? label(reasons, reason, bn)
        : response.status === 403 ? t('Access denied. Check your role and MFA.', 'অনুমতি নেই। ভূমিকা ও এমএফএ দেখুন।')
        : response.status === 400 ? t('Check the highlighted values. URLs must be public HTTPS addresses.', 'মানগুলো দেখুন। ঠিকানা অবশ্যই প্রকাশ্য HTTPS হতে হবে।')
        : t('Change rejected', 'পরিবর্তন প্রত্যাখ্যাত'))
    } catch { say(t('Connection failed', 'সংযোগ ব্যর্থ')) }
    finally { wait(false) }
    return false
  }
  return { message, busy, send }
}

function Failure({ status, t, retry }: { status: number; t: T; retry: () => void }) {
  return <div role="alert">{status === 401 ? <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a>
    : status === 403 ? t('Access denied. Check your role and MFA.', 'অনুমতি নেই। ভূমিকা ও এমএফএ দেখুন।')
    : <button onClick={retry}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}</div>
}

function TermsFields({ t, value }: { t: T; value?: Terms }) {
  return <>
    <label>{t('Dataset licence', 'ডেটাসেট লাইসেন্স')}<input name="licence" required maxLength={200} defaultValue={value?.licence} /></label>
    <label>{t('Licence address', 'লাইসেন্সের ঠিকানা')}<input name="licenceUrl" type="url" required defaultValue={value?.licenceUrl} /></label>
    <label>{t('Attribution', 'কৃতিত্ব স্বীকার')}<input name="attribution" required maxLength={500} defaultValue={value?.attribution} /></label>
    <label>{t('Allowed URL prefixes, one per line', 'অনুমোদিত ঠিকানা, প্রতি লাইনে একটি')}<textarea name="allowedUrls" required rows={3} defaultValue={value?.allowedUrls.join('\n')} /></label>
    <label>{t('Retrieval method', 'সংগ্রহের পদ্ধতি')}<select name="method" defaultValue={value?.method ?? 'manual-import'}>{methods.map(m => <option key={m}>{m}</option>)}</select></label>
    <label>{t('Requests per minute', 'প্রতি মিনিটে অনুরোধ')}<input name="rate" type="number" min={1} max={60} required defaultValue={value?.requestsPerMinute ?? 6} /></label>
    <label>{t('Parallel requests', 'একসাথে অনুরোধ')}<input name="concurrency" type="number" min={1} max={4} required defaultValue={value?.concurrency ?? 1} /></label>
    <label>{t('Refresh every (hours)', 'হালনাগাদের ব্যবধান (ঘণ্টা)')}<input name="refresh" type="number" min={1} max={8760} required defaultValue={value?.refreshHours ?? 168} /></label>
    <fieldset className="evidence-scope"><legend>{t('Acquisition permissions', 'সংগ্রহের অনুমতি')}</legend>
      <label className="check"><input type="checkbox" name="retainSnapshots" defaultChecked={value?.retainSnapshots} />
        {t('Licence permits retaining raw snapshots', 'লাইসেন্স মূল স্ন্যাপশট রাখার অনুমতি দেয়')}</label>
      <label className="check"><input type="checkbox" name="allowBrowser" defaultChecked={value?.allowBrowser} />
        {t('Permit offline rendering for a permitted page', 'অনুমোদিত পৃষ্ঠা অফলাইনে রেন্ডারের অনুমতি দিন')}</label>
      <label className="check"><input type="checkbox" name="allowAiExtraction" defaultChecked={value?.allowAiExtraction} />
        {t('Licence permits local AI extraction from retained snapshots', 'লাইসেন্স সংরক্ষিত স্ন্যাপশটে লোকাল এআই ব্যবহারের অনুমতি দেয়')}</label>
    </fieldset>
    <label>{t('Languages (two-letter codes)', 'ভাষা (দুই অক্ষরের কোড)')}<input name="languages" required defaultValue={value?.languages.join(', ') ?? 'en'} /></label>
    <label>{t('Field scope, comma separated', 'ক্ষেত্রের সীমা, কমা দিয়ে')}<input name="fields" required defaultValue={value?.fields.join(', ')} /></label>
    <label>{t('Academic cycles (start years)', 'শিক্ষাবর্ষ (শুরুর বছর)')}<input name="cycles" required defaultValue={value?.cycles.join(', ')} /></label>
    <fieldset><legend>{t('Data categories', 'তথ্যের বিভাগ')}</legend>{categories.map(c => <label key={c} className="check">
      <input type="checkbox" name="categories" value={c} defaultChecked={value?.categories.includes(c)} />{c}</label>)}</fieldset>
    <label>{t('Rights evidence address', 'অনুমতির প্রমাণের ঠিকানা')}<input name="evidenceUrl" type="url" required defaultValue={value?.evidenceUrl} /></label>
    <label>{t('Evidence SHA-256', 'প্রমাণের SHA-256')}<input name="evidenceHash" required pattern="[0-9a-fA-F]{64}" defaultValue={value?.evidenceHash} /></label>
  </>
}

export function SourceRegistry({ bn, country }: { bn: boolean; country?: string }) {
  const t: T = (en, bangla) => bn ? bangla : en
  const [filter, setFilter] = useState({ page: 0, query: country ?? '', state: '' })
  const [data, setData] = useState<Page>()
  const [error, fail] = useState(0)
  // Rendered only after the client has loaded the workspace, so the address is readable here.
  const [selected, select] = useState(() => typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('source') ?? '')
  const [version, bump] = useState(0)
  const { message, busy, send } = useSend(bn)
  const reload = useCallback(() => bump(v => v + 1), [])
  useEffect(() => {
    let current = true
    api.GET('/v1/sources', { params: { query: filter } }).then(({ data, response }) => {
      if (!current) return
      if (data) { setData(data); fail(0) } else fail(response.status)
    }).catch(() => { if (current) fail(503) })
    return () => { current = false }
  }, [filter, version])
  function open(id: string) {
    select(id)
    const search = new URLSearchParams(location.search)
    if (id) search.set('source', id)
    else search.delete('source')
    history.replaceState(null, '', location.pathname + (search.size ? '?' + search : ''))
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    const saved = await send(h => api.POST('/v1/sources', { headers: h, body: {
      code: text(form, 'code'), name: text(form, 'name'), publisher: text(form, 'publisher'),
      destination: text(form, 'destination').toUpperCase(), institutionId: text(form, 'institutionId') || null, terms: terms(form),
    } }))
    if (saved) { element.reset(); reload() }
  }
  if (error) return <Failure status={error} t={t} retry={reload} />
  if (!data) return <p>{t('Loading…', 'লোড হচ্ছে…')}</p>
  return <section className="sources">
    <p>{t('Only verified sources count toward live coverage. Submitters cannot review their own revisions.', 'শুধু যাচাইকৃত উৎস সক্রিয় কভারেজে গণ্য হয়। জমাদাতা নিজের সংস্করণ পর্যালোচনা করতে পারেন না।')}</p>
    <form onSubmit={e => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      setFilter({ page: 0, query: text(form, 'q'), state: text(form, 'state') })
    }}>
      <input type="search" name="q" maxLength={100} defaultValue={country} aria-label={t('Search sources', 'উৎস খুঁজুন')} placeholder={t('Name, code or country', 'নাম, কোড বা দেশ')} />
      <select name="state" aria-label={t('Status', 'অবস্থা')}>
        <option value="">{t('All statuses', 'সব অবস্থা')}</option>
        {Object.keys(states).map(key => <option key={key} value={key}>{label(states, key, bn)}</option>)}
      </select>
      <button>{t('Filter', 'ফিল্টার')}</button>
    </form>
    <ul>{data.items.length === 0 && <li>{filter.query || filter.state
      ? t('No sources match this filter.', 'এই ফিল্টারে কোনো উৎস নেই।') : t('No sources submitted yet.', 'এখনও কোনো উৎস জমা হয়নি।')}</li>}
      {data.items.map(row => <li key={row.id}>
        <div><strong>{row.name}</strong><div>{row.code} · {row.destination} · {row.publisher}</div></div>
        <span className="state" data-state={row.state}>{label(states, row.state, bn)}</span>
        <button aria-expanded={selected === row.id} onClick={() => open(selected === row.id ? '' : row.id)}>
          {selected === row.id ? t('Close', 'বন্ধ') : t('Review', 'দেখুন')}<span className="sr"> {row.name}</span></button>
      </li>)}</ul>
    {filter.page > 0 && <button onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>{t('Previous', 'আগের')}</button>}
    {data.more && <button onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>{t('Next', 'পরবর্তী')}</button>}
    {selected && <SourceDetail key={selected} id={selected} bn={bn} version={version} changed={reload} />}
    {data.canSubmit && <details className="new-source"><summary>{t('Submit a source', 'নতুন উৎস জমা দিন')}</summary>
      <form className="stack" onSubmit={submit}>
        <label>{t('Source code (lowercase)', 'উৎস কোড (ছোট হাতের)')}<input name="code" required pattern="[a-z0-9\-]{3,64}" /></label>
        <label>{t('Name', 'নাম')}<input name="name" required maxLength={200} /></label>
        <label>{t('Publisher', 'প্রকাশক')}<input name="publisher" required maxLength={200} /></label>
        <label>{t('Destination code', 'গন্তব্য দেশের কোড')}<input name="destination" defaultValue={country} required pattern="[A-Za-z]{2}" maxLength={2} /></label>
        <label>{t('Institution ID (optional)', 'প্রতিষ্ঠান আইডি (ঐচ্ছিক)')}<input name="institutionId" pattern="[0-9a-fA-F\-]{36}" /></label>
        <TermsFields t={t} />
        <button disabled={busy}>{t('Submit for review', 'পর্যালোচনায় পাঠান')}</button>
      </form>
    </details>}
    <div role="status">{message}</div>
  </section>
}

function SourceDetail({ id, bn, version, changed }: { id: string; bn: boolean; version: number; changed: () => void }) {
  const t: T = (en, bangla) => bn ? bangla : en
  const [data, setData] = useState<Detail>()
  const [error, fail] = useState(0)
  const { message, busy, send } = useSend(bn)
  useEffect(() => {
    let current = true
    api.GET('/v1/sources/{id}', { params: { path: { id } } }).then(({ data, response }) => {
      if (!current) return
      if (data) { setData(data); fail(0) } else fail(response.status)
    }).catch(() => { if (current) fail(503) })
    return () => { current = false }
  }, [id, version])
  if (error) return <Failure status={error} t={t} retry={changed} />
  if (!data) return <p>{t('Loading…', 'লোড হচ্ছে…')}</p>
  const { source, revisions } = data
  const when = (value: string) => new Date(value).toLocaleString(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
  const path = { id }
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? ''
    const form = new FormData(event.currentTarget)
    if (!confirm(t('Confirm change', 'পরিবর্তন নিশ্চিত করুন') + ' · ' + label(actions, action, bn) + ' · ' + source.name + '?')) return
    if (await send(h => api.POST('/v1/sources/{id}/decisions', { params: { path }, headers: h, body: {
      version: source.version, action, revision: Number(source.latestRevision),
      reviewBy: text(form, 'reviewBy') || null, note: text(form, 'note'),
    } }))) changed()
  }
  async function schedule(enabled: boolean) {
    if (await send(h => api.POST('/v1/sources/{id}/schedule', { params: { path }, headers: h, body: { version: source.version, enabled } }))) changed()
  }
  async function revise(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (await send(h => api.POST('/v1/sources/{id}/revisions', { params: { path }, headers: h, body: { version: source.version, terms: terms(form) } }))) changed()
  }
  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    if (await send(h => api.POST('/v1/sources/{id}/fields', { params: { path }, headers: h, body: {
      institutionId: source.institutionId ?? (text(form, 'fieldInstitution') || null),
      programmeId: text(form, 'programmeId') || null, programmeRevision: Number(form.get('programmeRevision')) || null,
      category: text(form, 'category'), cycle: Number(form.get('cycle')),
      subject: text(form, 'subject'), field: text(form, 'field'), value: text(form, 'value'), evidenceUrl: text(form, 'evidenceUrl'),
      evidenceHash: text(form, 'evidenceHash').toLowerCase(), pointer: text(form, 'pointer'), checkedOn: text(form, 'checkedOn'),
    } }))) { element.reset(); changed() }
  }
  const approved = revisions.find(r => r.number === source.approvedRevision)
  const canApprove = data.canReview && source.state !== 'revoked' && source.state !== 'rejected' && Number(source.latestRevision) > 0 && source.approvedRevision !== source.latestRevision
  return <article className="source" aria-labelledby="source-title">
    <h2 id="source-title">{source.name}</h2>
    <p><span className="state" data-state={source.state}>{label(states, source.state, bn)}</span>
      {source.reviewBy && <> · {t('Review by', 'পুনঃযাচাই')} {source.reviewBy}</>}
      {source.nextRun && <> · {t('Collection due', 'সংগ্রহ নির্ধারিত')} {when(source.nextRun)}</>}</p>
    <form onSubmit={decide}>
      <label>{t('Reason', 'কারণ')}<input name="note" required maxLength={500} /></label>
      {canApprove && <>
        <label>{t('Review again by', 'আবার যাচাই করবেন')}<input name="reviewBy" type="date" /></label>
        <button value="approve" disabled={busy}>{t('Approve latest revision', 'সর্বশেষ সংস্করণ অনুমোদন')}</button>
        <button value="reject" disabled={busy}>{label(actions, 'reject', bn)}</button>
      </>}
      {source.state !== 'paused' && <button value="pause" disabled={busy}>{label(actions, 'pause', bn)}</button>}
      {data.canReview && source.state === 'paused' && <button value="resume" disabled={busy}>{label(actions, 'resume', bn)}</button>}
      {data.canReview && source.state !== 'revoked' && <button value="revoke" disabled={busy}>{label(actions, 'revoke', bn)}</button>}
    </form>
    {data.canSubmit && <p>{source.nextRun
      ? <button disabled={busy} onClick={() => schedule(false)}>{t('Stop scheduled collection', 'নির্ধারিত সংগ্রহ বন্ধ')}</button>
      : <button disabled={busy} onClick={() => schedule(true)}>{t('Schedule collection', 'সংগ্রহের সময় নির্ধারণ')}</button>}</p>}
    <div role="status">{message}</div>
    {data.lead && <section aria-label={t('Inventory note', 'তালিকার নোট')}>
      <h3>{t('Inventory note', 'তালিকার নোট')}</h3>
      <dl>
        <dt>{t('Listed address', 'তালিকাভুক্ত ঠিকানা')}</dt><dd><a href={data.lead.url} rel="noreferrer" target="_blank">{data.lead.url}</a></dd>
        <dt>{t('Why it is not approved', 'কেন অনুমোদিত নয়')}</dt><dd>{data.lead.blocker || t('Rights not reviewed', 'অধিকার যাচাই হয়নি')}</dd>
        {data.lead.licence && <><dt>{t('Licence noted', 'উল্লিখিত লাইসেন্স')}</dt><dd>{data.lead.licence}</dd></>}
        <dt>{t('Category and language', 'বিভাগ ও ভাষা')}</dt><dd>{data.lead.category} · {data.lead.language} · {t('reviewed', 'যাচাই')} {data.lead.reviewedOn}</dd>
      </dl>
    </section>}
    <h3>{t('Revisions', 'সংস্করণ')}</h3>
    {revisions.map(revision => <details key={revision.number} open={revision.number === source.latestRevision}>
      <summary>{t('Revision', 'সংস্করণ')} {revision.number} · {when(revision.at)}
        {revision.number === source.approvedRevision && ' · ' + t('approved', 'অনুমোদিত')}</summary>
      <dl>
        <dt>{t('Licence', 'লাইসেন্স')}</dt><dd><a href={revision.terms.licenceUrl} rel="noreferrer" target="_blank">{revision.terms.licence}</a></dd>
        <dt>{t('Attribution', 'কৃতিত্ব স্বীকার')}</dt><dd>{revision.terms.attribution}</dd>
        <dt>{t('Allowed addresses', 'অনুমোদিত ঠিকানা')}</dt><dd>{revision.terms.allowedUrls.join(' · ')}</dd>
        <dt>{t('Retrieval', 'সংগ্রহ')}</dt><dd>{revision.terms.method} · {revision.terms.requestsPerMinute}/min · ×{revision.terms.concurrency} · {revision.terms.refreshHours}h</dd>
        <dt>{t('Snapshot retention', 'স্ন্যাপশট সংরক্ষণ')}</dt><dd>{revision.terms.retainSnapshots
          ? t('Raw permitted', 'মূল স্ন্যাপশট অনুমোদিত') : t('Hash and metadata only', 'শুধু হ্যাশ ও মেটাডেটা')}</dd>
        <dt>{t('Offline renderer', 'অফলাইন রেন্ডারার')}</dt><dd>{revision.terms.allowBrowser
          ? t('Permitted', 'অনুমোদিত') : t('Disabled', 'বন্ধ')}</dd>
        <dt>{t('Local AI extraction', 'লোকাল এআই নিষ্কাশন')}</dt><dd>{revision.terms.allowAiExtraction
          ? t('Permitted', 'অনুমোদিত') : t('Disabled', 'বন্ধ')}</dd>
        <dt>{t('Scope', 'সীমা')}</dt><dd>{revision.terms.categories.join(', ')} · {revision.terms.fields.join(', ')} · {revision.terms.cycles.join(', ')} · {revision.terms.languages.join(', ')}</dd>
        <dt>{t('Rights evidence', 'অনুমতির প্রমাণ')}</dt><dd><a href={revision.terms.evidenceUrl} rel="noreferrer" target="_blank">{revision.terms.evidenceUrl}</a><br /><code>{revision.terms.evidenceHash}</code></dd>
      </dl>
    </details>)}
    {data.canSubmit && <details><summary>{t('Submit new revision', 'নতুন সংস্করণ জমা দিন')}</summary>
      <form className="stack" onSubmit={revise}><TermsFields t={t} value={revisions[0]?.terms} /><button disabled={busy}>{t('Submit for review', 'পর্যালোচনায় পাঠান')}</button></form>
    </details>}
    <h3>{t('Published fields and evidence', 'প্রকাশিত তথ্য ও প্রমাণ')}</h3>
    <ul>{data.fields.length === 0 && <li>{t('No fields linked yet.', 'এখনও কোনো তথ্য যুক্ত নেই।')}</li>}
      {data.fields.map(field => <li key={field.id}>
        <div><strong>{field.subject} · {field.field}: {field.value}</strong>
          <div>{field.category} · {field.cycle} · {t('revision', 'সংস্করণ')} {field.revision} · {t('checked', 'যাচাই')} {field.checkedOn} · {field.attribution}</div>
          <div><a href={field.evidenceUrl} rel="noreferrer" target="_blank">{t('Evidence', 'প্রমাণ')}: {field.pointer}</a></div>
          <code>{field.evidenceHash}</code>
          {field.programmeId && <div><a href={'/programmes/' + field.programmeId + '/evidence'}>
            {t('Programme evidence', 'প্রোগ্রামের প্রমাণ')}</a>{' · '}{t('Programme revision', 'প্রোগ্রাম সংস্করণ')} {field.programmeRevision}</div>}
        </div>
        <span className="state" data-state={field.live ? 'verified' : 'paused'}>{field.live ? t('Live', 'সক্রিয়') : t('Not live', 'সক্রিয় নয়')}</span>
      </li>)}</ul>
    {data.canReview && source.state === 'verified' && approved && <details><summary>{t('Link a published field', 'প্রকাশিত তথ্য যুক্ত করুন')}</summary>
      <form className="stack" onSubmit={link}>
        <label>{t('Data category', 'তথ্যের বিভাগ')}<select name="category">{approved.terms.categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>{t('Academic cycle', 'শিক্ষাবর্ষ')}<select name="cycle">{approved.terms.cycles.map(c => <option key={c}>{c}</option>)}</select></label>
        {!source.institutionId && <label>{t('Institution ID, if applicable', 'প্রযোজ্য হলে প্রতিষ্ঠানের আইডি')}
          <input name="fieldInstitution" pattern="[0-9a-fA-F\-]{36}" />
        </label>}
        <fieldset className="evidence-scope"><legend>{t('Published programme, if applicable', 'প্রযোজ্য হলে প্রকাশিত প্রোগ্রাম')}</legend>
          <p><a href="/programmes">{t('Find the programme and its evidence revision', 'প্রোগ্রাম ও প্রমাণের সংস্করণ খুঁজুন')}</a></p>
          <label>{t('Programme ID', 'প্রোগ্রাম আইডি')}<input name="programmeId" pattern="[0-9a-fA-F\-]{36}" /></label>
          <label>{t('Published revision', 'প্রকাশিত সংস্করণ')}<input name="programmeRevision" type="number" min={1} max={2147483647} /></label>
        </fieldset>
        <label>{t('Field', 'ক্ষেত্র')}<select name="field">{approved.terms.fields.map(f => <option key={f}>{f}</option>)}</select></label>
        <label>{t('Subject (institution or programme)', 'বিষয় (প্রতিষ্ঠান বা প্রোগ্রাম)')}<input name="subject" required maxLength={200} /></label>
        <label>{t('Published value', 'প্রকাশিত মান')}<input name="value" required maxLength={2000} /></label>
        <label>{t('Evidence address', 'প্রমাণের ঠিকানা')}<input name="evidenceUrl" type="url" required /></label>
        <label>{t('Evidence SHA-256', 'প্রমাণের SHA-256')}<input name="evidenceHash" required pattern="[0-9a-fA-F]{64}" /></label>
        <label>{t('Location in evidence', 'প্রমাণের কোথায়')}<input name="pointer" required maxLength={500} /></label>
        <label>{t('Checked on', 'যাচাইয়ের তারিখ')}<input name="checkedOn" type="date" required /></label>
        <button disabled={busy}>{t('Link field to evidence', 'প্রমাণের সাথে যুক্ত করুন')}</button>
      </form>
    </details>}
    <h3>{t('Approval history', 'অনুমোদনের ইতিহাস')}</h3>
    <ul>{data.decisions.map((decision, index) => <li key={index}>
      <div><strong>{label(actions, decision.action, bn)} · {t('revision', 'সংস্করণ')} {decision.revision}</strong>
        <div>{when(decision.at)} · {decision.actor}{decision.note && ' · ' + decision.note}</div></div>
    </li>)}</ul>
  </article>
}

export function CoverageMatrix({ bn }: { bn: boolean }) {
  const t: T = (en, bangla) => bn ? bangla : en
  const [filter, setFilter] = useState<{ page: number; destination?: string; category?: string; cycle?: number; institution?: string }>({ page: 0 })
  const [data, setData] = useState<Coverage>()
  const [error, fail] = useState(0)
  const [version, bump] = useState(0)
  useEffect(() => {
    let current = true
    api.GET('/v1/sources/coverage', { params: { query: filter } }).then(({ data, response }) => {
      if (!current) return
      if (data) { setData(data); fail(0) } else fail(response.status)
    }).catch(() => { if (current) fail(503) })
    return () => { current = false }
  }, [filter, version])
  if (error) return <Failure status={error} t={t} retry={() => bump(v => v + 1)} />
  const number = (value: number | string) => Number(value).toLocaleString(bn ? 'bn' : 'en', { useGrouping: false })
  const filtered = !!(filter.destination || filter.category || filter.cycle || filter.institution)
  return <section className="coverage">
    <p>{t('Destination × institution × data category × academic cycle. Missing rows mean unknown coverage, not zero providers.', 'গন্তব্য × প্রতিষ্ঠান × তথ্যের বিভাগ × শিক্ষাবর্ষ। সারি না থাকা মানে কভারেজ অজানা।')}</p>
    <form onSubmit={e => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      setData(undefined)
      setFilter({ page: 0, destination: text(form, 'destination') || undefined, category: text(form, 'category') || undefined,
        institution: text(form, 'institution') || undefined,
        cycle: Number(form.get('cycle')) || undefined })
    }}>
      <input name="destination" maxLength={2} pattern="[A-Za-z]{2}" aria-label={t('Destination code', 'গন্তব্য দেশের কোড')} placeholder={t('Country', 'দেশ')} />
      <input name="institution" pattern="[0-9a-fA-F\-]{36}" aria-label={t('Institution ID', 'প্রতিষ্ঠানের আইডি')} placeholder={t('Institution ID', 'প্রতিষ্ঠানের আইডি')} />
      <select name="category" aria-label={t('Data category', 'তথ্যের বিভাগ')}><option value="">{t('All categories', 'সব বিভাগ')}</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
      <input name="cycle" type="number" min={2000} max={2100} aria-label={t('Academic cycle', 'শিক্ষাবর্ষ')} placeholder={t('Cycle', 'বর্ষ')} />
      <button>{t('Filter', 'ফিল্টার')}</button>
    </form>
    {!data ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      <p role="status">{t('Live cells', 'সক্রিয় ঘর')}: {number(data.live)} / {number(data.total)}</p>
      {data.items.length === 0 ? <p>{filtered ? t('No coverage matches this filter.', 'এই ফিল্টারে কোনো কভারেজ নেই।')
        : t('No sources are registered, so coverage is unknown.', 'কোনো উৎস নেই, তাই কভারেজ অজানা।')}</p> :
        <div className="matrix" role="region" tabIndex={0} aria-label={t('Coverage matrix', 'কভারেজ তালিকা')}>
          <table>
            <thead><tr>{[t('Destination', 'গন্তব্য'), t('Institution', 'প্রতিষ্ঠান'), t('Category', 'বিভাগ'), t('Cycle', 'বর্ষ'),
              t('Verified / sources', 'যাচাইকৃত / উৎস'), t('Live / fields', 'সক্রিয় / তথ্য'), t('Status', 'অবস্থা')].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{data.items.map(cell => <tr key={[cell.destination, cell.institutionId, cell.category, cell.cycle].join('|')}>
              <th scope="row">{cell.destination}</th>
              <td>{cell.institutionName ?? cell.institutionId ?? t('All institutions', 'সব প্রতিষ্ঠান')}</td>
              <td>{cell.category}</td><td>{number(cell.cycle)}</td>
              <td>{number(cell.verifiedSources)} / {number(cell.sources)}</td>
              <td>{number(cell.liveFields)} / {number(cell.fields)}</td>
              <td><span className="state" data-state={cell.status}>{label(coverageStates, cell.status, bn)}</span></td>
            </tr>)}</tbody>
          </table>
        </div>}
      {filter.page > 0 && <button onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>{t('Previous', 'আগের')}</button>}
      {data.more && <button onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>{t('Next', 'পরবর্তী')}</button>}
    </>}
  </section>
}
