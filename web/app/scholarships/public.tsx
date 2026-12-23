'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useSettings } from '../store'
import { api, eligibilityHeaders } from '../eligibility/client'
import { Favourite } from '../saved/actions'
import { coverage, certainty, kinds, type Schema, type T } from './model'
import '../catalogue/catalogue.css'
import { ShareWhatsApp } from '../updates/share'
import './awards.css'

function useTranslation():T {
  const bn = useSettings().language==='bn'
  return (en,local) => bn ? local : en
}

function providerLink(a:Schema['AwardDetails']) {
  return '/scholarships?provider='+encodeURIComponent(new URL(a.provider.website).href)
}

function Coverage({a}:{a:Schema['AwardDetails']}) {
  const t = useTranslation()
  return <div className="award-summary">
    <strong>{t(...coverage[a.funding])}</strong>
    {!a.benefits.length && <p>{t('No verified benefits listed.','যাচাইকৃত সুবিধা নেই।')}</p>}
    {a.benefits.map((b,i) => <p key={i}><strong>{t(...kinds[b.kind])}</strong> · {b.coverage}
      {b.amount != null && <> · {b.currency} {b.amount}</>} · {b.basis}</p>)}
    <p className="award-date" data-certainty={a.call.certainty}>
      {t('Deadline','শেষ তারিখ')} · {t(...certainty[a.call.certainty])} {a.call.deadline} {a.call.zone}
    </p>
    <p>{a.call.wording}</p>
    <a href={a.source.officialSource} rel="noreferrer">{t('Official source','অফিসিয়াল উৎস')}</a> · {t('Checked','যাচাই')} {a.source.checkedOn}
  </div>
}

function Decision({decision}:{decision:Schema['FundingDecision']}) {
  const t = useTranslation()
  const labels:Record<string,string> = {
    eligible:t('Meets listed conditions','উল্লিখিত শর্ত পূরণ হয়েছে'), ineligible:t('Does not meet listed conditions','শর্ত পূরণ হয়নি'),
    review:t('Needs review','যাচাই প্রয়োজন'), citizenship:t('Citizenship','নাগরিকত্ব'), age:t('Age','বয়স'),
    grade:t('Grade or scale','গ্রেড বা স্কেল'),work:t('Work experience','কাজের অভিজ্ঞতা'),conditions:t('Additional conditions','অন্যান্য শর্ত'),
    'not-open':t('Applications have not opened','আবেদন শুরু হয়নি'),closed:t('Deadline passed','সময় শেষ'),deadline:t('Unconfirmed deadline','অনিশ্চিত সময়সীমা'),
  }
  return <div className="award-outcome" data-status={decision.status}><strong>{labels[decision.status]}</strong>
    {!!decision.failed.length && <p>{t('Not met','অপূর্ণ')} · {decision.failed.map(k=>labels[k]).join(', ')}</p>}
    {!!decision.review.length && <p>{t('Check','যাচাই করুন')} · {decision.review.map(k=>labels[k]).join(', ')}</p>}
  </div>
}

function ProgrammeLink({id}:{id:string}) {
  const t = useTranslation()
  const [title,set] = useState<string>()
  useEffect(()=>{
    const controller = new AbortController()
    api.GET('/v1/admissions/programmes/{id}',{params:{path:{id}},signal:controller.signal})
      .then(({data})=>{if (!controller.signal.aborted) set(data?.programme.title ?? '')})
      .catch(()=>{if (!controller.signal.aborted) set('')})
    return ()=>controller.abort()
  },[id])
  return <li>{title ? <a href={'/programmes/'+id}>{title}</a> : title==null ? '…' : t('Programme unavailable','প্রোগ্রাম পাওয়া যায়নি')}</li>
}

export function AwardDetail({id}:{id:string}) {
  const t = useTranslation()
  const [item,set] = useState<Schema['AwardView']>()
  const [status,code] = useState(0)
  useEffect(()=>{
    let active=true
    api.GET('/v1/admissions/scholarships/{id}',{params:{path:{id}}}).then(({data,response})=>{
      if (active) {set(data);code(response.status)}
    }).catch(()=>{if(active)code(503)})
    return ()=>{active=false}
  },[id])
  const a = item?.details
  const r = a?.conditions
  const unknown=t('Not stated','উল্লেখ নেই')
  return <article className="wrap catalogue awards">
    <a href="/scholarships">{t('All scholarships','সব বৃত্তি')}</a>
    {!a || !r ? <p role="status">{!status ? t('Loading…','লোড হচ্ছে…') : status===404 ? t('Award unavailable.','বৃত্তি পাওয়া যায়নি।') :
      <button onClick={()=>location.reload()}>{t('Retry','আবার চেষ্টা করুন')}</button>}</p> : <>
      <h1>{a.title}</h1>
      <a href={providerLink(a)}>{a.provider.name}</a> · {a.cycle}
      <Favourite kind="scholarships" id={id}/><ShareWhatsApp path={'/scholarships/'+id} title={a.title}/>
      <h2>{t('What this award covers','বৃত্তির সুবিধা')}</h2>
      <Coverage a={a}/>
      <p>{t('Places','আসন')} · {a.quota ?? unknown}</p>
      <p>{t('Only the benefits listed above are documented. Verify costs and exclusions with the provider.',
        'শুধু উল্লিখিত সুবিধাগুলো নথিভুক্ত। খরচ ও বাদ দেওয়া বিষয়গুলো যাচাই করুন।')}</p>
      <h2>{t('Eligibility','যোগ্যতা')}</h2>
      <p>{r.wording}</p>
      <p>{t('Citizenship','নাগরিকত্ব')} · {r.citizenships.join(', ') || (r.complete ? t('Unrestricted','সবার জন্য') : unknown)}</p>
      {(r.minAge!=null || r.maxAge!=null) && <p>{t('Age range','বয়সসীমা')} · {r.minAge ?? '—'} – {r.maxAge ?? '—'}</p>}
      {r.minimumGrade!=null && <p>{t('Minimum grade','সর্বনিম্ন গ্রেড')} · {r.minimumGrade} · {r.gradeScale}</p>}
      {r.workMonths!=null && <p>{t('Minimum months worked','কাজের ন্যূনতম মাস')} · {r.workMonths}</p>}
      {!r.complete && <p>{t('Additional conditions need verification.','আরও শর্ত যাচাই প্রয়োজন।')}</p>}
      <h2>{t('Linked programmes','সংশ্লিষ্ট প্রোগ্রাম')}</h2>
      {a.programmes.length ? <ul>{a.programmes.map(p=><ProgrammeLink key={p} id={p}/>)}</ul> : <p>{unknown}</p>}
      <h2>{t('Application','আবেদন')}</h2>
      {a.call.opens && <p>{t('Opens','শুরু')} · {a.call.opens} · {t(...certainty[a.call.certainty])}</p>}
      <p>{a.call.wording} · {a.call.zone}</p>
      <a className="award-apply" rel="noreferrer" href={a.applicationUrl}>{t('Official application','অফিসিয়াল আবেদন')} ↗</a>
    </>}
  </article>
}

export function Scholarships({query,provider,page}:{query:string;provider:string;page:number}) {
  const t=useTranslation()
  const [catalogue,set] = useState<Schema['AwardPage']>()
  const [result,show] = useState<Schema['FundingResults']>()
  const [busy,lock] = useState(false)
  const [error,fail] = useState(false)
  const [current,move] = useState(page)
  const [answers,remember] = useState<Schema['FundingAnswers']>()
  useEffect(()=>{
    let active=true
    api.GET('/v1/admissions/scholarships',{params:{query:{q:query,provider,page}}}).then(({data})=>{
      if (active) {set(data);fail(!data)}
    }).catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[query,provider,page])
  async function match(input:Schema['FundingAnswers'],next:number) {
    lock(true)
    fail(false)
    try {
      const {data}=await api.POST('/v1/admissions/scholarships/match',{headers:await eligibilityHeaders(),
        body:{answers:input,query,provider,page:next}})
      if (!data) throw Error()
      show(data)
      remember(input)
      move(next)
    } catch { fail(true); show(undefined) }
    finally {lock(false)}
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    const value=(key:string)=>String(form.get(key)??'').trim()||null
    const number=(key:string)=>value(key)==null?null:Number(value(key))
    void match({citizenship:value('citizenship')?.toUpperCase()??null,age:number('age'),grade:number('grade'),
      gradeScale:value('scale'),workMonths:number('work')},0)
  }
  const first=catalogue?.items[0]?.details
  const rows=result?.items ?? catalogue?.items.map(award=>({award,decision:null})) ?? []
  const href=(n:number)=>'/scholarships?'+new URLSearchParams({q:query,provider,page:String(n)})
  const total=Number(result?.total ?? catalogue?.total ?? 0)
  const index=result ? current : page
  return <section className="wrap catalogue awards">
    <h1>{t('Scholarships and funding','বৃত্তি ও অর্থায়ন')}</h1>
    {provider && first && <section><h2>{first.provider.name}</h2><p>{first.provider.profile}</p>
      <a href={first.provider.website} rel="noreferrer">{t('Provider website','প্রদানকারীর ওয়েবসাইট')}</a></section>}
    <form className="cat-search" action="/scholarships">
      {provider && <input type="hidden" name="provider" value={provider}/>}
      <label>{t('Search awards','বৃত্তি খুঁজুন')}<input name="q" type="search" maxLength={200} defaultValue={query}/></label>
      <button>{t('Search','খুঁজুন')}</button>
      <a href="/scholarships">{t('All awards','সব বৃত্তি')}</a>
    </form>
    <details><summary>{t('Check my matches for free','বিনামূল্যে যোগ্যতা যাচাই')}</summary>
      <p>{t('Optional answers are used for this check only. Results are a guide. Verify all conditions with the provider.',
        'ঐচ্ছিক উত্তর শুধু এই যাচাইয়ের জন্য। সব শর্ত প্রদানকারীর সঙ্গে যাচাই করুন।')}</p>
      <form onSubmit={submit} autoComplete="off" onChange={()=>show(undefined)}>
        <div className="award-question">
          <label>{t('Citizenship code','নাগরিকত্ব কোড')}<input name="citizenship" maxLength={2} pattern="[A-Za-z]{2}" placeholder="BD"/></label>
          <label>{t('Age if relevant','প্রযোজ্য হলে বয়স')}<input name="age" type="number" min="0" max="120"/></label>
          <label>{t('Grade','গ্রেড')}<input name="grade" type="number" step="any" min="0" max="10000"/></label>
          <label>{t('Grade scale','গ্রেড স্কেল')}<input name="scale" maxLength={80}/></label>
          <label>{t('Months worked','কাজের মাস')}<input name="work" type="number" min="0" max="1200"/></label>
        </div>
        <div className="cat-buttons"><button disabled={busy}>{t('Check eligibility','যোগ্যতা যাচাই')}</button>
          <button type="reset" disabled={busy} onClick={()=>{show(undefined);remember(undefined);fail(false)}}>{t('Clear answers','উত্তর মুছুন')}</button></div>
      </form>
    </details>
    {error && <p role="alert">{t('Could not load. Check values and retry.','তথ্য যাচাই করে আবার চেষ্টা করুন।')} <button onClick={()=>location.reload()}>{t('Reload','লোড করুন')}</button></p>}
    <p role="status">{busy || !catalogue && !error ? t('Loading…','লোড হচ্ছে…') :
      catalogue && <>{result ? t('Matching results','মিলের ফলাফল') : t('Catalogue awards','তালিকায় বৃত্তি')} · {total}</>}</p>
    {catalogue && !rows.length && <p>{t('No published awards found.','প্রকাশিত বৃত্তি পাওয়া যায়নি।')}</p>}
    {rows.map(({award,decision})=><article key={award.id} className="award-line">
      <h2><a href={'/scholarships/'+award.id}>{award.details.title}</a></h2>
      <a href={providerLink(award.details)}>{award.details.provider.name}</a> · {award.details.cycle}
      {decision && <Decision decision={decision}/>}
      <Coverage a={award.details}/>
    </article>)}
    <div className="cat-buttons">{[index-1,index+1].filter(n=>n>=0 && (n<index || n*12<total)).map(n=>{
      const label=n<index?t('Previous','আগের'):t('Next','পরের')
      return result && answers ? <button disabled={busy} key={n} onClick={()=>void match(answers,n)}>{label}</button> :
        <a key={n} href={href(n)}>{label}</a>
    })}</div>
  </section>
}
