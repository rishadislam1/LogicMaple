import { useState } from 'react'
import type { components } from '../api/schema'
import { api, eligibilityHeaders } from '../eligibility/client'
import { readRows, recognize } from './import'

type Schema = components['schemas']
type Template = Schema['GradeTemplate']
const blank: Schema['TranscriptLine'] = { code: '', subject: '', grade: null, credits: null, prerequisite: null }
const empty: Schema['TranscriptDraft'] = { template: null, revision: null, complete: false, unit: 'semester',
  requirement: null, requiredEcts: null, modules: [blank] }

export function Worksheet({ selected, choose, bn }: { selected?: Template; choose: (x?: Template) => void; bn: boolean }) {
  const t = (en: string, local: string) => bn ? local : en
  const [sheet, update] = useState(empty)
  const [text, edit] = useState('')
  const [busy, lock] = useState(false)
  const [message, say] = useState('')
  const [version, remember] = useState<string | null>(null)
  const [result, show] = useState<{ report: Schema['GradeReport']; template?: Template }>()
  const report = result?.template === selected ? result?.report : undefined
  const reasons: Record<string,string> = {
    unsupported: t('No sourced conversion','সমর্থিত রূপান্তর নেই'),
    duplicate: t('Resolve duplicate module codes','একই কোড একাধিকবার এসেছে'),
    incomplete: t('Complete and confirm all rows','সব তথ্য পূরণ ও নিশ্চিত করুন'),
    'outside-scale': t('Grade outside scale','নম্বর স্কেলের বাইরে'),
    'below-pass': t('Below the pass mark','পাস নম্বরের নিচে'),
    unmapped: t('Map a subject to this prerequisite','পূর্বশর্তের সঙ্গে বিষয় মিলান'),
    'pass-unknown': t('Pass mark unknown','পাস নম্বর অজানা'),
  }
  function change(values: Partial<typeof sheet>) {
    update({ ...sheet, ...values })
    show(undefined)
    say('')
  }
  function clear() {
    update(empty)
    edit('')
    show(undefined)
    choose()
    say('')
  }
  async function upload(file: File, image: boolean) {
    lock(true)
    say('')
    try {
      if (!image && file.size > 100000) throw Error()
      const raw = image ? await recognize(file) : await file.text()
      if (!raw.trim() || raw.length > 100000) throw Error()
      edit(raw)
      say(t('Check the text and import the rows below.','লেখা যাচাই করে নিচে সারিগুলো আমদানি করুন।'))
    } catch { say(t('Could not read this file. Enter modules manually.','ফাইল পড়া যায়নি। নিজে তথ্য লিখুন।')) }
    finally { lock(false) }
  }
  async function perform(action: string) {
    if (busy || (action === 'delete' && !confirm(t('Delete the saved transcript and clear this worksheet?', 'সংরক্ষিত ট্রান্সক্রিপ্ট ও ফরম মুছবেন?')))) return
    const draft = { ...sheet, template: selected?.id ?? null, revision: selected?.revision ?? null }
    lock(true)
    say('')
    try {
      const path = '/v1/admissions/grades/transcript'
      if (action === 'load') {
        const { data, response } = await api.GET(path)
        if (!data) throw Error(String(response.status))
        if (!data.draft) { remember(null); say(t('No saved transcript.','সংরক্ষিত ট্রান্সক্রিপ্ট নেই।')); return }
        if (!confirm(t('Replace the worksheet with your saved copy?', 'সংরক্ষিত তথ্য দিয়ে ফরম প্রতিস্থাপন করবেন?'))) return
        clear()
        remember(data.version)
        update(data.draft)
        say(t('Loaded. Select the applicable template again before converting.','লোড হয়েছে। রূপান্তরের আগে আবার টেমপ্লেট নির্বাচন করুন।'))
        return
      }
      const headers = await eligibilityHeaders()
      if (action === 'delete' && version) {
        const { response } = await api.DELETE(path, { headers, params: { query: { version } } })
        if (!response.ok) throw Error(String(response.status))
        clear()
        remember(null)
        say(t('Transcript deleted.','ট্রান্সক্রিপ্ট মুছে ফেলা হয়েছে।'))
      } else if (action === 'save') {
        const { data, response } = await api.PUT(path, { headers, body: { draft, version } })
        if (!data) throw Error(String(response.status))
        remember(data.version)
        say(t('Private transcript saved.','ব্যক্তিগত ট্রান্সক্রিপ্ট সংরক্ষিত।'))
      } else {
        show(undefined)
        const { data, response } = await api.POST('/v1/admissions/grades/calculate', { headers, body: draft })
        if (!data) throw Error(String(response.status))
        show({ report: data, template: selected })
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      say(['401','403'].includes(code) ? t('Sign in with a student account.','শিক্ষার্থী অ্যাকাউন্টে প্রবেশ করুন।') :
        code === '409' ? t('Reload the saved copy or select a current template.','সংরক্ষিত কপি লোড করুন বা বর্তমান টেমপ্লেট বাছুন।') :
          t('Check the values and try again.','তথ্য যাচাই করে আবার চেষ্টা করুন।'))
    } finally { lock(false) }
  }
  const fields = [['code','Module code','কোড'],['subject','Subject','বিষয়'],['grade','Grade','নম্বর'],
    ['credits','Credits','ক্রেডিট'],['prerequisite','Maps to','পূর্বশর্ত']] as const
  const display = (v: string | number | null) => v == null ? '—' : Number(v).toLocaleString(bn ? 'bn' : 'en', { maximumFractionDigits: 6 })
  return <>
    <h2>{t('Transcript worksheet','ট্রান্সক্রিপ্ট ফরম')}</h2>
    <p>{t('Files stay on this device. Calculate sends the worksheet for processing. Only Save keeps a private copy. Load before editing a saved transcript.',
      'ফাইল এই ডিভাইসে থাকে। হিসাবের জন্য ফরম পাঠানো হয়। সংরক্ষণ করলেই ব্যক্তিগত কপি রাখা হয়। সম্পাদনার আগে লোড করুন।')}</p>
    <div className="eligibility-actions">
      <button disabled={busy} onClick={() => void perform('load')}>{t('Load private transcript','ব্যক্তিগত ট্রান্সক্রিপ্ট লোড')}</button>
      <button disabled={busy} onClick={() => { if (confirm(t('Clear unsaved entries?', 'ফরম খালি করবেন?'))) clear() }}>{t('Clear worksheet','ফরম খালি করুন')}</button>
      {version && <button disabled={busy} onClick={() => void perform('delete')}>{t('Delete saved transcript','সংরক্ষিত ট্রান্সক্রিপ্ট মুছুন')}</button>}
    </div>
    <details><summary>{t('Import a transcript','ট্রান্সক্রিপ্ট আমদানি')}</summary>
      <div className="eligibility-fields">
        {[false,true].map(image => <label key={String(image)}>{image ? t('Optional English OCR · PNG/JPEG ≤ 5 MB','ঐচ্ছিক ইংরেজি OCR · PNG/JPEG ≤ ৫ এমবি') :
          t('Plain CSV or TSV ≤ 100 KB','CSV বা TSV ≤ ১০০ কেবি')}
          <input type="file" disabled={busy} accept={image ? 'image/png,image/jpeg' : '.csv,.tsv'} onChange={e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void upload(file, image)
          }}/></label>)}
      </div>
      <label>{t('Review up to 150 lines. Separate code, subject, grade, credits and optional prerequisite with commas or tabs. No quotes.',
        'সর্বোচ্চ ১৫০ সারি। কোড, বিষয়, নম্বর, ক্রেডিট ও ঐচ্ছিক পূর্বশর্ত কমা বা ট্যাব দিয়ে আলাদা করুন। উদ্ধৃতি নয়।')}
        <textarea rows={5} disabled={busy} value={text} maxLength={100000} onChange={e => edit(e.target.value)}/></label>
      <div className="eligibility-actions"><button disabled={!text || busy} onClick={() => {
        try {
          const modules = readRows(text)
          if (sheet.modules.some(m => Object.values(m).some(Boolean)) && !confirm(t('Replace existing rows?', 'বর্তমান সারি বদলাবেন?'))) return
          change({ modules, complete: false })
          edit('')
        } catch { say(t('Check the columns and row count.','কলাম ও সারির সংখ্যা যাচাই করুন।')) }
      }}>{t('Import rows','সারি আমদানি')}</button></div>
    </details>
    <form className="eligibility-form" autoComplete="off" onSubmit={e => { e.preventDefault(); void perform('calculate') }}>
      <fieldset disabled={busy}><legend>{t('Credits and prerequisites','ক্রেডিট ও পূর্বশর্ত')}</legend>
        <div className="eligibility-fields">
          <label>{t('Credit unit','ক্রেডিট একক')}<select value={sheet.unit} onChange={e => change({ unit: e.target.value })}>
            <option value="semester">{t('Semester credits','সেমিস্টার ক্রেডিট')}</option><option value="ects">ECTS</option>
            <option value="other">{t('Other','অন্যান্য')}</option></select></label>
          <label>{t('Prerequisite name','পূর্বশর্তের নাম')}<input maxLength={120} value={sheet.requirement ?? ''} onChange={e => change({ requirement: e.target.value })}/></label>
          <label>{t('Required ECTS','প্রয়োজনীয় ECTS')}<input type="number" min="0" max="1000" step="any" value={sheet.requiredEcts ?? ''} onChange={e => change({ requiredEcts: e.target.value || null })}/></label>
        </div>
        <p>{t('Enter the same prerequisite name under Maps to for each relevant subject. Only passing modules count toward ECTS.',
          'প্রাসঙ্গিক প্রতিটি বিষয়ে একই পূর্বশর্ত লিখুন। শুধু উত্তীর্ণ বিষয় ECTS-এ গণনা করা হয়।')}</p>
      </fieldset>
      {sheet.modules.map((line, i) => <fieldset key={i} disabled={busy}><legend>{t('Module','মডিউল')} {i + 1}</legend>
        <div className="eligibility-fields">{fields.map(([name,en,local]) => {
          const numeric = name === 'grade' || name === 'credits'
          return <label key={name}>{t(en,local)}<input type={numeric ? 'number' : 'text'} step={numeric ? 'any' : undefined}
            maxLength={120} value={line[name] ?? ''} onChange={e => change({ modules: sheet.modules.map((m,j) =>
              j === i ? { ...m, [name]: numeric ? e.target.value || null : e.target.value } : m) })}/></label>
        })}</div>
        {sheet.modules.length > 1 && <button type="button" className="eligibility-text" onClick={() =>
          change({ modules: sheet.modules.filter((_,j) => i !== j), complete: false })}>{t('Remove module','মডিউল সরান')} {i+1}</button>}
      </fieldset>)}
      <div className="eligibility-actions"><button type="button" disabled={busy || sheet.modules.length >= 150}
        onClick={() => change({ modules: [...sheet.modules, blank], complete: false })}>{t('Add module','মডিউল যোগ করুন')}</button>
        <label><input type="checkbox" disabled={busy} checked={sheet.complete} onChange={e => change({ complete: e.target.checked })}/> {t('All modules reviewed and complete','সব মডিউল যাচাই ও সম্পূর্ণ')}</label></div>
      <div className="eligibility-actions">
        <button disabled={busy} className="action">{t('Calculate','হিসাব করুন')}</button>
        <button disabled={busy} type="button" onClick={() => void perform('save')}>{t('Save private transcript','ব্যক্তিগত ট্রান্সক্রিপ্ট সংরক্ষণ')}</button>
      </div>
    </form>
    <p role="status">{busy ? t('Working…','কাজ চলছে…') : message}</p>
    {report && <aside className="grade-note" aria-live="polite"><h2>{t('Informal estimate','অনানুষ্ঠানিক হিসাব')}</h2>
      <p>{t('Weighted CGPA','ওজনযুক্ত সিজিপিএ')} · {display(report.average)}</p>
      <p>{report.evidence?.scale.target ?? t('Converted grade','রূপান্তরিত গ্রেড')} · {display(report.converted)} {reasons[report.gradeStatus]}</p>
      <p>{t('Mapped ECTS','মিলেছে ECTS')} · {display(report.mappedEcts)} {reasons[report.creditStatus]}</p>
      <p>{t('ECTS shortfall','ECTS ঘাটতি')} · {display(report.shortfall)}</p>
      <p>{t('Sum of grades × credits divided by total credits. Conversion uses the unrounded average. A dash means unresolved.',
        'নম্বর ও ক্রেডিটের গুণফলের যোগফল মোট ক্রেডিট দিয়ে ভাগ করা হয়। মূল গড় দিয়ে রূপান্তর হয়। ড্যাশ মানে অমীমাংসিত।')}</p>
    </aside>}
  </>
}
