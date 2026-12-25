'use client'
import { useEffect, useState } from 'react'
import { api } from '../eligibility/client'
import type { Schema } from '../articles/model'
import { useStudioCopy } from './copy'
import { Samples, ServiceScope } from './shared'
import '../store/tools/tools.css'

export function Services({ kind }: { kind?: string }) {
  const { t, type } = useStudioCopy()
  const bn = t('en', 'bn') === 'bn'
  const [data, setData] = useState<Schema['StudioPage']>()
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    api.GET('/v1/studio/services').then(r => r.data ? setData(r.data) : fail(true)).catch(() => fail(true))
  }, [attempt])
  const shown = data?.services.filter(x => !kind || x.kind === kind)
  const one = kind ? shown?.[0] : undefined
  const title = one ? (bn ? one.bn : one.en).title : 'LogicMaple Studio'
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <div className="tool-band">
      <h1>{title}</h1>
      <p>{one ? (bn ? one.bn : one.en).summary : t('Website builds, web apps and custom automation, scoped and agreed before any work starts.', 'ওয়েবসাইট, ওয়েব অ্যাপ ও অটোমেশন। কাজ শুরুর আগে পরিধি ঠিক করা হয়।')}</p>
      <p className="row"><a href={'/services/request' + (kind ? '?type=' + kind : '')}>{t('Request a project', 'প্রজেক্টের অনুরোধ করুন')}</a><a href="/me/projects">{t('My enquiries', 'আমার অনুরোধ')}</a>{kind && <a href="/services">{t('All services', 'সব সেবা')}</a>}</p>
    </div>
    {failed ? <p role="alert">{t('Services could not load.', 'সেবা লোড হয়নি।')} <button onClick={() => { fail(false); retry(x => x + 1) }}>{t('Try again', 'আবার চেষ্টা')}</button></p>
      : !shown ? <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p>
      : !shown.length ? <p>{t('This service is not offered right now.', 'এই সেবাটি এখন নেই।')}</p>
      : one ? <ServiceScope service={one} level="h2" />
      : <div className="tool-grid">{shown.map(x => <article className="tool-card" key={x.kind}>
        <h2>{(bn ? x.bn : x.en).title}</h2><p>{(bn ? x.bn : x.en).summary}</p>
        <ServiceScope service={x} />
        <footer><a href={'/services/' + x.kind}>{t('Details', 'বিস্তারিত')}<span className="sr-only"> {type(x.kind)}</span></a><a href={'/services/request?type=' + x.kind}>{t('Request', 'অনুরোধ')}</a></footer>
      </article>)}</div>}
    <h2>{t('How it works', 'যেভাবে কাজ হয়')}</h2>
    <ol>
      <li>{t('Send a brief. It stays private to you and the staff who handle it.', 'সংক্ষিপ্ত বিবরণ পাঠান। এটি গোপন থাকে।')}</li>
      <li>{t('We review it and ask questions if something is unclear.', 'আমরা পর্যালোচনা করি ও প্রয়োজনে প্রশ্ন করি।')}</li>
      <li>{t('Scope and price are agreed in writing before work starts. Sending a brief costs nothing and commits you to nothing.', 'কাজ শুরুর আগে পরিধি ও মূল্য লিখিতভাবে ঠিক হয়। অনুরোধ পাঠাতে খরচ নেই।')}</li>
    </ol>
    {data && <><h2>{t('Work samples', 'কাজের নমুনা')}</h2><Samples samples={data.samples.filter(x => !kind || x.service === kind)} /></>}
  </section>
}
