'use client'
import { Favourite } from '../saved/actions'

import { useEffect, useState } from 'react'
import { createDirectoryClient } from '../api/client'
import type { components } from '../api/schema'
import { useSettings } from '../store'
import { pickName } from './names'
import './catalogue.css'

type Schemas = components['schemas']
type Destination = Schemas['DestinationView']
type Institution = Schemas['InstitutionView']
type Evidence = Schemas['DirectoryEvidence']
const api = createDirectoryClient()

function Source({ evidence, bn }: { evidence: Evidence; bn: boolean }) {
  return <p className="cat-source"><a href={evidence.url}>{bn ? 'প্রমাণের উৎস' : 'Evidence source'}</a>
    {' · '}<time dateTime={evidence.checkedOn}>{evidence.checkedOn}</time><br />{evidence.note}</p>
}

type Props = { kind: 'countries' | 'universities'; id?: string; q?: string; destination?: string; after?: string }
type Data = Schemas['DestinationPage'] | Schemas['InstitutionPage'] | Destination | Institution

export default function Catalogue({ kind, id, q = '', destination, after }: Props) {
  const lang = useSettings().language
  const bn = lang === 'bn'
  const text = (en: string, local: string) => bn ? local : en
  const countries = kind === 'countries'
  const [state, setState] = useState<{ data?: Data; status?: number }>({})
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal }
    const request = countries
      ? id ? api.GET('/v1/catalogue/destinations/{code}', { ...options, params: { path: { code: id } } })
        : api.GET('/v1/catalogue/destinations', { ...options, params: { query: { q, after } } })
      : id ? api.GET('/v1/catalogue/institutions/{id}', { ...options, params: { path: { id } } })
        : api.GET('/v1/catalogue/institutions', { ...options, params: { query: { q, after, destination } } })
    request.then(({ data, response }) => {
      if (!controller.signal.aborted) setState({ data, status: response.status })
    }).catch(() => { if (!controller.signal.aborted) setState({ status: 503 }) })
    return () => controller.abort()
  }, [countries, id, q, after, destination, retry])

  const data = state.data
  const title = data && 'items' in data ? undefined
    : data && 'name' in data ? (data.facts ? pickName(data.facts.names, lang) || data.name : data.name)
    : data && 'id' in data ? pickName(data.facts.names, lang) : undefined
  const heading = title || (countries ? text('Study destinations', 'পড়াশোনার গন্তব্য') : text('Universities', 'বিশ্ববিদ্যালয়'))
  const root = '/' + kind
  const back = destination && !countries ? '/countries/' + encodeURIComponent(destination) : countries ? '/universities' : '/countries'
  function more(cursor: string) {
    const query = new URLSearchParams({ after: cursor })
    if (q) query.set('q', q)
    if (destination) query.set('destination', destination)
    return root + '?' + query
  }

  return <section className="catalogue wrap">
    <title>{heading + ' | LogicMaple'}</title>
    <nav aria-label={text('Catalogue', 'ক্যাটালগ')} className="cat-nav">
      {id && <a href={root}>{countries ? text('All destinations', 'সব গন্তব্য') : text('All universities', 'সব বিশ্ববিদ্যালয়')}</a>}
      <a href={back}>{countries ? text('Browse universities', 'বিশ্ববিদ্যালয় দেখুন') : text('Browse destinations', 'গন্তব্য দেখুন')}</a>
    </nav>
    <h1>{heading}</h1>
    {id && title && <Favourite kind={kind} id={id}/>}
    {!id && <form action={root} className="cat-search">
      {destination && <input type="hidden" name="destination" value={destination} />}
      <label>{countries ? text('Find a destination', 'গন্তব্য খুঁজুন') : text('Find a university', 'বিশ্ববিদ্যালয় খুঁজুন')}
        <input type="search" name="q" maxLength={120} defaultValue={q} />
      </label>
      <button>{text('Search', 'খুঁজুন')}</button>
    </form>}
    {state.status === undefined && <p role="status">{text('Loading catalogue…', 'ক্যাটালগ লোড হচ্ছে…')}</p>}
    {state.status === 404 && <p role="alert">{text('This record could not be found.', 'এই রেকর্ডটি পাওয়া যায়নি।')}</p>}
    {state.status !== undefined && state.status !== 404 && !data && <div role="alert">
      <p>{text('The catalogue is unavailable.', 'ক্যাটালগ এখন পাওয়া যাচ্ছে না।')}</p>
      <button onClick={() => { setState({}); setRetry(n => n + 1) }}>{text('Try again', 'আবার চেষ্টা করুন')}</button>
    </div>}
    {data && 'items' in data && <>
      {data.items.length === 0 ? <p>{text('No matching records.', 'মিল আছে এমন রেকর্ড নেই।')}</p> :
        <ul className="cat-list">{data.items.map(item => 'code' in item ? <li key={item.code}>
          <span className="cat-code">{item.code}</span>
          <a href={'/countries/' + item.code}>{(item.facts && pickName(item.facts.names, lang)) || item.name}</a>
          <small>{item.coverage === 'verified' ? text('Verified', 'যাচাইকৃত') : text('Verification pending', 'যাচাই বাকি')}</small>
        </li> : <li key={item.id}>
          <span className="cat-code">{item.destinationCode}</span>
          <a href={'/universities/' + item.id}>{pickName(item.facts.names, lang)}</a>
          <small>{item.facts.ownership}</small>
        </li>)}</ul>}
      {after && <a href={root + '?' + new URLSearchParams({ ...(q ? { q } : {}), ...(destination ? { destination } : {}) })}>{text('First page', 'প্রথম পৃষ্ঠা')}</a>}
      {data.next && <a className="cat-next" href={more(data.next)}>{text('Next page', 'পরের পৃষ্ঠা')}</a>}
    </>}
    {data && 'code' in data && <>
      {!data.facts ? <p role="status">{text('Verification pending. There are no verified details for this destination yet.', 'যাচাই বাকি। এই গন্তব্যের যাচাইকৃত তথ্য এখনো নেই।')}</p> :
        <CountryDetails item={data} bn={bn} />}
      <a href={'/universities?destination=' + data.code}>{text('Universities in this destination', 'এই গন্তব্যের বিশ্ববিদ্যালয়')}</a>
    </>}
    {data && 'id' in data && <UniversityDetails item={data} bn={bn} />}
  </section>
}

function Aliases({ names }: { names: Schemas['LocalizedName'][] }) {
  return <ul>{names.map(name => <li key={name.language + name.name} lang={name.language}>{name.name} <small>({name.language})</small></li>)}</ul>
}

function CountryDetails({ item, bn }: { item: Destination; bn: boolean }) {
  const facts = item.facts!
  const t = (en: string, local: string) => bn ? local : en
  return <div className="cat-details">
    <div className="cat-nav"><a href={'/countries/'+item.code+'/guide'}>{t('Study guide','পড়াশোনার নির্দেশিকা')}</a>
      <a href="/tools/costs">{t('Budget calculator','বাজেট হিসাব')}</a></div>
    <dl><dt>{t('Territory', 'অঞ্চল')}</dt><dd>{facts.territory} ({item.territoryCode})</dd>
      <dt>{t('Recognition authority', 'স্বীকৃতি কর্তৃপক্ষ')}</dt><dd>{facts.recognitionAuthority}</dd>
      <dt>{t('Region', 'ভৌগোলিক অঞ্চল')}</dt><dd>{facts.region}</dd></dl>
    <section><h2>{t('Names', 'নাম')}</h2><Aliases names={facts.names} /></section>
    <section><h2>{t('EU and EEA periods', 'ইইউ ও ইইএ সময়কাল')}</h2>
      {facts.membership.length === 0 && <p>{t('No verified periods.', 'যাচাইকৃত সময়কাল নেই।')}</p>}
      {facts.membership.map(period => <div key={period.from}>
        <p>{period.from} – {period.until ?? t('open-ended', 'শেষ তারিখ নেই')}<br />
        {t('EU membership', 'ইইউ সদস্যপদ')}: {period.eu ? t('Yes', 'হ্যাঁ') : t('No', 'না')}<br />
        {t('EEA membership', 'ইইএ সদস্যপদ')}: {period.eea ? t('Yes', 'হ্যাঁ') : t('No', 'না')}</p>
        <Source evidence={period.evidence} bn={bn} />
      </div>)}
    </section>
    <section><h2>{t('Applicant categories', 'আবেদনকারীর বিভাগ')}</h2>
      {facts.applicantCategories.length === 0 && <p>{t('No verified categories.', 'যাচাইকৃত বিভাগ নেই।')}</p>}
      {facts.applicantCategories.map(category => <div key={category.code}><h3>{category.code}</h3>
        <p>{category.description}</p><Source evidence={category.evidence} bn={bn} /></div>)}
    </section>
    <section><h2>{t('Cities', 'শহর')}</h2>
      {facts.cities.length === 0 && <p>{t('No verified cities.', 'যাচাইকৃত শহর নেই।')}</p>}
      {facts.cities.map(city => <div key={city.code}><Aliases names={city.names} /></div>)}
    </section>
    <Source evidence={facts.evidence} bn={bn} />
  </div>
}

function UniversityDetails({ item, bn }: { item: Institution; bn: boolean }) {
  const t = (en: string, local: string) => bn ? local : en
  const facts = item.facts
  return <div className="cat-details">
    <dl><dt>{t('Destination', 'গন্তব্য')}</dt><dd><a href={'/countries/' + item.destinationCode}>{item.destinationCode}</a></dd>
      <dt>{t('Ownership', 'মালিকানা')}</dt><dd>{facts.ownership}</dd></dl>
    <p><a href={'/programmes?institution=' + item.id}>{t('Browse programmes at this university', 'এই বিশ্ববিদ্যালয়ের প্রোগ্রাম দেখুন')}</a></p>
    <section><h2>{t('Names and aliases', 'নাম ও বিকল্প নাম')}</h2><Aliases names={facts.names} /></section>
    <section><h2>{t('Campuses', 'ক্যাম্পাস')}</h2>{facts.campuses.length === 0 && <p>{t('No verified campuses.', 'যাচাইকৃত ক্যাম্পাস নেই।')}</p>}
      {facts.campuses.map(campus => <div key={campus.id}>
        <a href={'/countries/' + campus.destinationCode}>{campus.destinationCode}</a> · {campus.cityCode}
        <Aliases names={campus.names} />
      </div>)}
    </section>
    <section><h2>{t('Accreditation and recognition', 'অ্যাক্রেডিটেশন ও স্বীকৃতি')}</h2>
      {facts.accreditation.length === 0 && <p>{t('No verified accreditation records.', 'যাচাইকৃত অ্যাক্রেডিটেশন নেই।')}</p>}
      {facts.accreditation.map((item, index) => <div key={index}><h3>{item.authority}</h3>
        <p>{item.decision} · {item.from}{item.until ? ' – ' + item.until : ''}</p><Source evidence={item.evidence} bn={bn} /></div>)}
    </section>
    <section><h2>{t('Official domains and identifiers', 'অফিসিয়াল ডোমেইন ও শনাক্তকারী')}</h2>
      {facts.officialDomains.length + facts.externalIds.length === 0 && <p>{t('No verified domains or identifiers.', 'যাচাইকৃত তথ্য নেই।')}</p>}
      <ul>{facts.officialDomains.map(domain => <li key={domain}><a href={'https://' + domain}>{domain}</a></li>)}
        {facts.externalIds.map(other => <li key={other.registry + ':' + other.value}>{other.registry} · {other.value}</li>)}</ul>
    </section>
    <Source evidence={facts.evidence} bn={bn} />
  </div>
}
