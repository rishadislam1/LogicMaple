'use client'

import { useEffect, useState } from 'react'
import type { components } from '../api/schema'
import { api } from './actions'
import './expansion.css'

type Queue = components['schemas']['ExpansionQueue']
const entries: Record<string, [string, string]> = {
  'no-sources': ['No registered sources', 'নিবন্ধিত উৎস নেই'],
  'rights-required': ['Source rights required', 'উৎসের অনুমতি প্রয়োজন'],
  'ready-for-import': ['Approved source available', 'অনুমোদিত উৎস আছে'],
  'awaiting-review': ['Awaiting review', 'পর্যালোচনার অপেক্ষায়'],
  'reviewed-evidence': ['Reviewed evidence', 'পর্যালোচিত প্রমাণ'],
}
const categories: Record<string, [string, string]> = {
  institutions: ['Institutions', 'প্রতিষ্ঠান'], programmes: ['Programmes', 'প্রোগ্রাম'],
  admissions: ['Admissions', 'ভর্তি'], fees: ['Fees', 'ফি'], scholarships: ['Scholarships', 'বৃত্তি'],
  visa: ['Visa', 'ভিসা'], deadlines: ['Deadlines', 'সময়সীমা'],
}

export default function CountryExpansion({ bn }: { bn: boolean }) {
  const t = (en: string, bangla: string) => bn ? bangla : en
  const [queue, setQueue] = useState<Queue>()
  const [error, setError] = useState(0)
  const [attempt, retry] = useState(0)
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState('')
  const [state, setState] = useState('')
  const number = (value: string | number) => Number(value).toLocaleString(bn ? 'bn' : 'en')
  const date = (value: string) => new Intl.DateTimeFormat(bn ? 'bn' : 'en', {
    dateStyle: 'medium', timeZone: 'UTC',
  }).format(new Date(value))
  const countries = queue?.countries.filter(country =>
    (!group || country.groups.includes(group)) && (!state || country.state === state) &&
    (country.name + ' ' + country.code).toLowerCase().includes(search.trim().toLowerCase())) ?? []

  useEffect(() => {
    const controller = new AbortController()
    api.GET('/v1/country-connectors/coverage', { signal: controller.signal })
      .then(({ data, response }) => {
        if (controller.signal.aborted) return
        if (data) setQueue(data)
        else setError(response.status)
      }).catch(() => { if (!controller.signal.aborted) setError(503) })
    return () => controller.abort()
  }, [attempt])

  if (error) return <div role="alert">
    {error === 401 ? <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন করুন')}</a> :
      error === 403 ? t('Access denied. Check your role and MFA.', 'অনুমতি নেই। ভূমিকা ও এমএফএ দেখুন।') :
      <><p>{t('The country queue is unavailable.', 'দেশের তালিকা পাওয়া যাচ্ছে না।')}</p>
        <button onClick={() => { setError(0); retry(value => value + 1) }}>{t('Retry', 'আবার চেষ্টা করুন')}</button></>}
  </div>
  if (!queue) return <p role="status">{t('Loading the country queue…', 'দেশের তালিকা লোড হচ্ছে…')}</p>

  return <section className="expansion" aria-label={t('Country coverage queue', 'দেশের কভারেজ তালিকা')}>
    <p>{t('Track source rights and review activity across all destinations. National coverage is unknown.', 'সব গন্তব্যে উৎসের অনুমতি ও পর্যালোচনা দেখুন। জাতীয় কভারেজ অজানা।')}</p>
    <div className="expansion-filters">
      <label>{t('Find a country', 'দেশ খুঁজুন')}<input type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
      {queue.groups.length > 0 && <label>{t('Group', 'গোষ্ঠী')}<select value={group} onChange={e => setGroup(e.target.value)}>
        <option value="">{t('All groups', 'সব গোষ্ঠী')}</option>
        {queue.groups.map(value => <option key={value}>{value}</option>)}
      </select></label>}
      <label>{t('Workflow status', 'কাজের অবস্থা')}<select value={state} onChange={e => setState(e.target.value)}>
        <option value="">{t('All statuses', 'সব অবস্থা')}</option>
        {Object.entries(entries).map(([key, words]) => <option key={key} value={key}>{t(...words)}</option>)}
      </select></label>
    </div>
    <p role="status">{number(countries.length)} / {number(queue.countries.length)} {t('destinations', 'গন্তব্য')}</p>
    {countries.length === 0 ? <p>{t('No countries match these filters.', 'এই ফিল্টারে কোনো দেশ মেলেনি।')}</p> :
      <div className="expansion-list">
        {countries.map(country => <details key={country.code} className="expansion-country" data-state={country.state}>
          <summary>
            <span><strong>{country.name}</strong> <small>{country.code}</small></span>
            <span className="expansion-status">{entries[country.state] ? t(...entries[country.state]) : country.state}</span>
            <span>{number(country.pending)} {t('pending', 'অপেক্ষমাণ')}</span>
          </summary>
          <div className="expansion-content">
            <p>{country.focus}</p>
            <dl>
              <div><dt>{t('Approved sources', 'অনুমোদিত উৎস')}</dt><dd>{number(country.approved)} / {number(country.sources)}</dd></div>
              <div><dt>{t('Scheduled', 'সময় নির্ধারিত')}</dt><dd>{number(country.scheduled)}</dd></div>
              <div><dt>{t('Reviewed proposals', 'পর্যালোচিত প্রস্তাব')}</dt><dd>{number(country.reconciled)}</dd></div>
              <div><dt>{t('Failed runs', 'ব্যর্থ রান')}</dt><dd>{number(country.failedRuns)}</dd></div>
              <div><dt>{t('Last capture', 'শেষ সংগ্রহ')}</dt><dd>{country.lastCapture
                ? <time dateTime={country.lastCapture}>{date(country.lastCapture)}</time> : '—'}</dd></div>
              <div><dt>{t('Next rights review', 'পরবর্তী অনুমতি যাচাই')}</dt><dd>{country.nextRightsReview
                ? <time dateTime={country.nextRightsReview}>{date(country.nextRightsReview)}</time> : '—'}</dd></div>
            </dl>
            {country.fieldGroups.some(group => Number(group.pending) + Number(group.reconciled) > 0) &&
              <ul className="expansion-groups">{country.fieldGroups.map(group => <li key={group.category}>
                <span>{categories[group.category] ? t(...categories[group.category]) : group.category}</span>
                <span>{number(group.pending)} {t('pending', 'অপেক্ষমাণ')} · {number(group.reconciled)} {t('reviewed', 'পর্যালোচিত')}</span>
              </li>)}</ul>}
            <nav aria-label={country.name}>
              <a href={'/admin/data/rights?country=' + country.code}>{t('Source rights', 'উৎসের অনুমতি')}</a>
              <a href={'/admin/data/reconciliation?country=' + country.code}>{t('Review imports', 'আমদানি পর্যালোচনা করুন')}</a>
            </nav>
          </div>
        </details>)}
      </div>}
  </section>
}
