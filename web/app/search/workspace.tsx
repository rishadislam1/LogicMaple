'use client'
import { SaveSearch } from '../saved/actions'

import { useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { levels } from '../admissions/labels'
import { createDirectoryClient } from '../api/client'
import { useSettings } from '../store'
import { Panel } from '../ui'
import { apiQuery, names, readSearch, searchUrl, type Initial, type SearchFields, type SearchResult, type SearchResults } from './model'
import { Natural } from '../tools/natural'
import { SearchBox } from './search-box'

const api = createDirectoryClient()
type Translate = (en: string, bn: string) => string

export function ResultsList({ items, bn }: { items: SearchResult[]; bn: boolean }) {
  const date = new Intl.DateTimeFormat(bn ? 'bn' : 'en', { dateStyle: 'medium', timeZone: 'UTC' })
  const cutoff = new Intl.DateTimeFormat(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  return <ul className="catalogue-hits">
    {items.map(item => <li key={`${item.kind}:${item.id}`}>
      <a href={item.url}>{item.title}</a>
      <p>{[item.institution, item.country, item.degree == null ? null : levels[Number(item.degree)]?.[bn ? 1 : 0], item.language].filter(Boolean).join(' · ')}</p>
      {item.closes && <p><strong>{bn ? 'শেষ তারিখ' : 'Closes'}</strong>{' '}
        <time dateTime={item.closes}>{cutoff.format(new Date(item.closes))} UTC</time></p>}
      {item.open && !item.closes && <p>{bn ? 'চলমান আবেদন' : 'Rolling applications'}</p>}
      {(item.moiConfirmed || item.funded) && <p>{[
        item.moiConfirmed && (bn ? 'শিক্ষার মাধ্যম গ্রহণযোগ্য বলে নিশ্চিত' : 'MOI confirmed for this applicant category'),
        item.funded && (bn ? 'বৃত্তির প্রমাণ যুক্ত' : 'Scholarship evidence linked'),
      ].filter(Boolean).join(' · ')}</p>}
      {item.checkedOn && <small>{bn ? 'উৎস যাচাই' : 'Source checked'}{' '}
        <time dateTime={item.checkedOn}>{date.format(new Date(item.checkedOn))}</time></small>}
    </li>)}
  </ul>
}

function Filters({ fields, data, t, bn, close }: { fields: SearchFields; data?: SearchResults; t: Translate; bn: boolean; close?: () => void }) {
  const router = useRouter()
  const id = useId()
  const facet = (kind: string) => data?.facets.filter(entry => entry.kind === kind) ?? []
  const values = (kind: string) => <datalist id={id + kind}>{facet(kind).map(entry =>
    <option key={entry.value} value={entry.value}>{entry.label} ({entry.count})</option>)}</datalist>
  const order = [['relevance', t('Relevance', 'প্রাসঙ্গিকতা')], ['title', t('Title A–Z', 'শিরোনাম অনুযায়ী')], ['closing', t('Closing first', 'আগে শেষ হবে')]]

  return <form action="/search" className="catalogue-filters" onSubmit={event => {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    const updated = readSearch(form)
    if (updated.degree != null || updated.field || updated.language || updated.intake || updated.maxCost || updated.cgpa ||
      updated.moi || updated.funding || updated.openNow || updated.closesBy) updated.kind = 'programmes'
    close?.()
    router.push(searchUrl(updated))
  }}>
    {fields.q && <input type="hidden" name="q" value={fields.q}/>}
    {fields.kind && <input type="hidden" name="kind" value={fields.kind}/>}
    <label>{t('Sort', 'সাজান')}<select name="sort" defaultValue={fields.sort ?? 'relevance'}>
      {order.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select></label>
    <label>{t('Degree', 'ডিগ্রি')}<select name="degree" defaultValue={fields.degree ?? ''}><option value="">{t('Any degree', 'সব ডিগ্রি')}</option>
      {levels.map((words, index) => <option key={words[0]} value={index}>{words[bn ? 1 : 0]}</option>)}
    </select></label>
    <label>{t('Field code', 'বিষয়ের কোড')}<input name="field" list={id + 'field'} defaultValue={fields.field} maxLength={200}/></label>{values('field')}
    <label>{t('Country code', 'দেশের কোড')}<input name="country" list={id + 'country'} defaultValue={fields.country} maxLength={2}/></label>{values('country')}
    <label>{t('Institution campus city', 'প্রতিষ্ঠানের ক্যাম্পাস শহর')}<input name="city" list={id + 'city'} defaultValue={fields.city} maxLength={40}/></label>{values('city')}
    <label>{t('Intake name', 'ভর্তির পর্বের নাম')}<input name="intake" defaultValue={fields.intake} maxLength={200}/></label>
    <label>{t('Language', 'ভাষা')}<input name="language" list={id + 'language'} defaultValue={fields.language} maxLength={200}/></label>{values('language')}
    <label>{t('Applicant category code', 'আবেদনকারী বিভাগের কোড')}<input name="applicant" defaultValue={fields.applicant} maxLength={200}/></label>
    <p className="filter-note">{t('Choose an applicant category for fee, CGPA and MOI filters.', 'ফি, সিজিপিএ ও শিক্ষার মাধ্যমের ফিল্টারে আবেদনকারীর বিভাগ দিন।')}</p>
    <fieldset><legend>{t('Recorded fees', 'নথিভুক্ত ফি')}</legend>
      <label>{t('Maximum amount', 'সর্বোচ্চ পরিমাণ')}<input name="maxCost" defaultValue={fields.maxCost} type="number" min="0" max="1000000000" step="any"/></label>
      <label>{t('Currency code', 'মুদ্রা কোড')}<input name="currency" defaultValue={fields.currency} maxLength={3}/></label>
      <label>{t('Fee basis', 'ফি প্রযোজ্য সময়')}<input name="basis" defaultValue={fields.basis} maxLength={200}/></label>
    </fieldset>
    <fieldset><legend>{t('Published grade minimum', 'প্রকাশিত ন্যূনতম ফলাফল')}</legend>
      <label>{t('Your CGPA', 'আপনার সিজিপিএ')}<input name="cgpa" defaultValue={fields.cgpa} type="number" min="0" max="100" step="any"/></label>
      <label>{t('Exact grade scale', 'গ্রেডের নির্দিষ্ট স্কেল')}<input name="scale" defaultValue={fields.scale} maxLength={200}/></label>
    </fieldset>
    <label>{t('Closes by (UTC)', 'যে তারিখের মধ্যে বন্ধ হবে (UTC)')}<input type="date" name="closesBy" defaultValue={fields.closesBy}/></label>
    {([
      ['openNow', t('Open now', 'এখন আবেদন চলছে')], ['moi', t('Confirmed MOI acceptance', 'শিক্ষার মাধ্যম গ্রহণযোগ্য বলে নিশ্চিত')],
      ['publicOnly', t('Public institutions only', 'শুধু সরকারি প্রতিষ্ঠান')], ['funding', t('Programme with linked scholarship evidence', 'বৃত্তির প্রমাণযুক্ত প্রোগ্রাম')],
    ] as const).map(([key, label]) => <label className="filter-check" key={key}>
      <input type="checkbox" name={key} value="true" defaultChecked={fields[key] === 'true'}/>{label}
    </label>)}
    <button className="action">{t('Apply filters', 'ফিল্টার প্রয়োগ করুন')}</button>
    <a href={searchUrl({ q: fields.q, kind: fields.kind })}>{t('Clear filters', 'ফিল্টার মুছুন')}</a>
  </form>
}

export function SearchWorkspace({ fields, initial, initialBn }: { fields: SearchFields; initial?: Initial<SearchResults>; initialBn: boolean }) {
  const bn = useSettings().language === 'bn'
  const t: Translate = (en, bnText) => bn ? bnText : en
  const [fetched, show] = useState<Initial<SearchResults>>()
  const [retry, setRetry] = useState(0)
  const result = initial && bn === initialBn && retry === 0 ? initial : fetched
  const [sheet, setSheet] = useState(false)
  useEffect(() => {
    if (initial && bn === initialBn && retry === 0) return
    const controller = new AbortController()
    api.GET('/v1/search', { params: { query: apiQuery(fields, bn) }, signal: controller.signal })
      .then(({ data, response }) => { if (!controller.signal.aborted) show({ data, status: response.status }) })
      .catch(() => { if (!controller.signal.aborted) show({ status: 503 }) })
    return () => controller.abort()
  }, [fields, initial, initialBn, bn, retry])
  const labels = Object.entries(names)
  const changeGroup = (kind?: string) => searchUrl({ q: fields.q, country: fields.country, kind,
    ...(kind === 'programmes' ? { ...fields, kind, after: undefined } : {}) })

  return <div className="wrap catalogue-search">
    <h1>{t('Search LogicMaple', 'LogicMaple-এ খুঁজুন')}</h1>
    <SearchBox fields={fields}/>
    <Natural/>
    <SaveSearch url={searchUrl({...fields,after:undefined})}/>
    <nav aria-label={t('Result groups', 'ফলাফলের বিভাগ')} className="search-groups">
      <a aria-current={!fields.kind ? 'page' : undefined} href={changeGroup()}>{t('All results', 'সব ফলাফল')}</a>
      {labels.map(([kind, words]) => <a aria-current={fields.kind === kind ? 'page' : undefined} key={kind} href={changeGroup(kind)}>{t(...words)}</a>)}
    </nav>
    <button className="action filter-toggle" aria-haspopup="dialog" onClick={() => setSheet(true)}>{t('Filters and sort', 'ফিল্টার ও সাজানো')}</button>
    {sheet && <Panel title={t('Filters and sort', 'ফিল্টার ও সাজানো')} close={() => setSheet(false)} drawer>
      <Filters fields={fields} data={result?.data} t={t} bn={bn} close={() => setSheet(false)}/>
    </Panel>}
    <div className="search-layout">
      <aside aria-label={t('Filters and sort', 'ফিল্টার ও সাজানো')}><Filters fields={fields} data={result?.data} t={t} bn={bn}/></aside>
      <div className="search-results" aria-live="polite">
        {!result ? <p role="status">{t('Searching the published catalogue…', 'প্রকাশিত ক্যাটালগে খোঁজা হচ্ছে…')}</p> :
          !result.data ? <div role="alert"><p>{result.status === 400 ? t('Check the filter values and required applicant details.', 'ফিল্টার ও প্রয়োজনীয় আবেদনকারীর তথ্য যাচাই করুন।') :
            result.status === 429 ? t('Too many searches. Try again shortly.', 'অনেকবার খোঁজা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।') :
              t('Search is unavailable right now.', 'এখন খোঁজা যাচ্ছে না।')}</p>
            {result.status !== 400 && <button className="action" onClick={() => { show(undefined); setRetry(value => value + 1) }}>{t('Try again', 'আবার চেষ্টা করুন')}</button>}</div> :
            result.data.groups.length === 0 ? <p>{t('No results match this search.', 'এই অনুসন্ধানে কোনো ফলাফল পাওয়া যায়নি।')}</p> :
            result.data.groups.map(group => <section className="search-result-group" key={group.kind} aria-labelledby={`results-${group.kind}`}>
              <h2 id={`results-${group.kind}`}>{names[group.kind] ? t(...names[group.kind]) : group.kind}</h2>
              <ResultsList items={group.items} bn={bn}/>
              <div className="search-pagination">
                {fields.after && <a href={searchUrl({ ...fields, after: undefined })}>{t('First page', 'প্রথম পৃষ্ঠা')}</a>}
                {group.next && (fields.kind ? <a href={searchUrl({ ...fields, after: group.next })}>{t('Next page', 'পরের পৃষ্ঠা')}</a> :
                  <a href={searchUrl({ ...fields, kind: group.kind, after: undefined })}>{t('View all', 'সব দেখুন')}{' '}{names[group.kind]?.[bn ? 1 : 0].toLowerCase()}</a>)}
              </div>
            </section>)}
      </div>
    </div>
  </div>
}
