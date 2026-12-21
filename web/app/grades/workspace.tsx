'use client'

import { useEffect, useState } from 'react'
import { useSettings } from '../store'
import { api, eligibilityHeaders } from '../eligibility/client'
import type { components } from '../api/schema'
import { Worksheet } from './worksheet'
import '../eligibility/eligibility.css'
import './grades.css'

type Template = components['schemas']['GradeTemplate']
type Scale = Template['scale']

export function GradeWorkspace({ admin = false }: { admin?: boolean }) {
  const bn = useSettings().language === 'bn'
  const t = (en: string, local: string) => bn ? local : en
  const [rows, list] = useState<Template[]>([])
  const [query, search] = useState({ q: '', page: 0 })
  const [status, setStatus] = useState(0)
  const [selected, select] = useState<Template>()
  const [busy, lock] = useState(false)
  const [message, say] = useState('')
  const [key, reset] = useState(0)
  const scale = selected?.scale

  useEffect(() => {
    let active = true
    const params = { query }
    const request = admin ? api.GET('/v1/admissions/admin/equivalences', { params }) :
      api.GET('/v1/admissions/grades/templates', { params })
    request.then(({ data, response }) => {
      if (!active) return
      list(data ?? [])
      setStatus(response.status)
    }).catch(() => { if (active) setStatus(503) })
    return () => { active = false }
  }, [admin, query])

  function choose(item?: Template) {
    select(item)
    reset(k => k + 1)
    say('')
  }
  async function publish(form: FormData, archive: boolean) {
    if (!confirm(t('Publish this change to the library?', 'লাইব্রেরিতে এই পরিবর্তন প্রকাশ করবেন?'))) return
    lock(true)
    say('')
    try {
      const value = (name: string) => String(form.get(name) ?? '').trim()
      const bands = value('bands') ? value('bands').split(/\r?\n/).map(line => {
        const pair = line.split(',').map(v => v.trim())
        if (pair.length !== 2 || !pair.every(v => v && Number.isFinite(Number(v)))) throw Error()
        return { threshold: pair[0], points: pair[1] }
      }) : []
      const input: Scale = { name: value('name'), target: value('target'), source: value('source'),
        checkedOn: value('checkedOn'), cycle: value('cycle'), worst: value('worst'), pass: value('pass'),
        best: value('best'), targetPass: value('targetPass'), targetBest: value('targetBest'), bands,
        semesterToEcts: value('factor') || null }
      const { data, response } = await api.POST('/v1/admissions/admin/equivalences', {
        headers: await eligibilityHeaders(), body: { scale: input, archived: archive,
          id: selected?.id ?? null, revision: selected?.revision ?? 0 } })
      if (response.status === 409) { say(t('Changed by another reviewer. Reload.', 'অন্যজন পরিবর্তন করেছেন। আবার লোড করুন।')); return }
      if (response.status === 403) { say(t('Publication permission required.', 'প্রকাশের অনুমতি প্রয়োজন।')); return }
      if (!data) throw Error()
      choose(data)
      search({ ...query })
      say(t('Revision saved.', 'সংস্করণ সংরক্ষিত।'))
    } catch { say(t('Check the source, pass limits and boundaries. Retry.', 'উৎস, পাস নম্বর ও সীমা পরীক্ষা করে আবার চেষ্টা করুন।')) }
    finally { lock(false) }
  }
  const limits = [['worst','Worst grade','সর্বনিম্ন মান'],['pass','Pass grade','পাস নম্বর'],['best','Best grade','সেরা মান'],
    ['targetPass','Target pass','লক্ষ্য পাস'],['targetBest','Target best','লক্ষ্য সেরা']] as const
  return <section className="wrap eligibility grades" aria-labelledby="grade-title">
    <h1 id="grade-title">{admin ? t('Grade equivalences','গ্রেড সমতা') : t('Grades and transcripts','গ্রেড ও ট্রান্সক্রিপ্ট')}</h1>
    <p>{admin ? t('Publish only verified rules for a named institution, scale and cycle.','শুধু যাচাইকৃত প্রতিষ্ঠানের নিয়ম ও শিক্ষাবর্ষ প্রকাশ করুন।') :
      t('Informal estimates only. Use one grading scale per transcript. Confirm results with your institution.','অনানুষ্ঠানিক হিসাব। একই স্কেল ব্যবহার করুন। ফলাফল প্রতিষ্ঠানের সঙ্গে যাচাই করুন।')}</p>
    <h2>{t('Template library','টেমপ্লেট লাইব্রেরি')}</h2>
    <form className="eligibility-actions" onSubmit={e => { e.preventDefault(); search({ q: String(new FormData(e.currentTarget).get('q')), page: 0 }) }}>
      <label>{t('Institution or scale','প্রতিষ্ঠান বা স্কেল')} <input name="q" type="search" maxLength={120}/></label>
      <button disabled={busy}>{t('Search','খুঁজুন')}</button>
    </form>
    {status === 0 ? <p role="status">{t('Loading…','লোড হচ্ছে…')}</p> : status === 401 || status === 403 ?
      <p role="alert">{t('Staff access required.','কর্মীর অনুমতি প্রয়োজন।')}</p> : status !== 200 ?
      <button className="action" onClick={() => search({ ...query })}>{t('Library unavailable. Retry','লাইব্রেরি পাওয়া যায়নি। আবার চেষ্টা করুন')}</button> : <>
      {!rows.length && <p>{t('No templates found.','কোনো টেমপ্লেট পাওয়া যায়নি।')}</p>}
      <div className="eligibility-actions">
        {rows.map(row => <button disabled={busy} key={row.id} aria-pressed={selected?.id === row.id} onClick={() => choose(row)}>
          {row.scale.name} · {row.scale.cycle} · v{row.revision} {row.archived && t('(archived)','(সংরক্ষিত)')}</button>)}
        {query.page > 0 && <button onClick={() => search({ ...query, page: query.page - 1 })}>{t('Previous','আগের')}</button>}
        {rows.length === 20 && <button onClick={() => search({ ...query, page: query.page + 1 })}>{t('Next','পরের')}</button>}
        {selected && <button disabled={busy} onClick={() => choose()}>{admin ? t('New template','নতুন টেমপ্লেট') : t('Clear selection','নির্বাচন বাতিল')}</button>}
      </div>
    </>}
    {scale && <aside className="grade-note"><strong>{scale.name} → {scale.target}</strong> · {scale.cycle} · v{selected.revision}
      <p>{t('Worst / pass / best','খারাপ / পাস / সেরা')} · {scale.worst} / {scale.pass} / {scale.best}</p>
      <p>{scale.bands.length ? scale.bands.map(b => b.threshold + ' → ' + b.points).join(' · ') :
        t('Linear from pass to best','পাস থেকে সেরা পর্যন্ত সরলরৈখিক')} · {scale.targetPass} → {scale.targetBest}</p>
      <p>{t('ECTS per semester credit','প্রতি সেমিস্টার ক্রেডিটে ECTS')} · {scale.semesterToEcts ?? '—'}</p>
      <a href={scale.source} rel="noreferrer" target="_blank">{t('Official source','অফিসিয়াল উৎস')}</a> · {scale.checkedOn}</aside>}
    {!admin ? <Worksheet selected={selected} choose={choose} bn={bn}/> : status === 200 &&
      <form key={key} className="eligibility-form" onSubmit={e => { e.preventDefault()
        void publish(new FormData(e.currentTarget), (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'archive') }}>
        <fieldset disabled={busy}><legend>{t('Source and formula','উৎস ও সূত্র')}</legend>
          <div className="eligibility-fields">
            <label>{t('Institution and scale','প্রতিষ্ঠান ও স্কেল')}<input required name="name" defaultValue={scale?.name}/></label>
            <label>{t('Target scale','লক্ষ্য স্কেল')}<input required name="target" defaultValue={scale?.target}/></label>
            <label>{t('Official HTTPS URL','অফিসিয়াল HTTPS লিংক')}<input required type="url" name="source" defaultValue={scale?.source}/></label>
            <label>{t('Checked on','যাচাইয়ের তারিখ')}<input required type="date" name="checkedOn" defaultValue={scale?.checkedOn}/></label>
            <label>{t('Academic cycle','শিক্ষাবর্ষ')}<input required name="cycle" defaultValue={scale?.cycle}/></label>
            {limits.map(([name,en,local]) => <label key={name}>{t(en,local)}<input required name={name} type="number" step="any" defaultValue={scale?.[name]}/></label>)}
            <label>{t('ECTS per semester credit, if sourced','উৎস থাকলে প্রতি সেমিস্টার ক্রেডিটে ECTS')}<input name="factor" type="number" step="any" min="0" defaultValue={scale?.semesterToEcts ?? ''}/></label>
          </div>
          <label>{t('Boundaries as threshold,points per line including pass. Leave blank only for linear conversion.',
            'প্রতি লাইনে সীমা,পয়েন্ট লিখুন। পাস অন্তর্ভুক্ত করুন। সরলরৈখিক হলে ফাঁকা রাখুন।')}
            <textarea rows={4} name="bands" defaultValue={scale?.bands.map(b => b.threshold + ',' + b.points).join('\n')}/></label>
        </fieldset>
        <div className="eligibility-actions"><button className="action" disabled={busy}>{selected?.archived ? t('Restore','ফিরিয়ে আনুন') : t('Publish','প্রকাশ করুন')}</button>
          {selected && !selected.archived && <button disabled={busy} value="archive">{t('Archive','আর্কাইভ')}</button>}</div>
      </form>}
    <p role="status">{message}</p>
  </section>
}
