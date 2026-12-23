'use client'
import { Favourite } from '../saved/actions'

import { useEffect, useState, type FormEvent } from 'react'
import { createDirectoryClient } from '../api/client'
import type { components } from '../api/schema'
import { useSettings } from '../store'
import { levels, modalities, ruleKinds, tabs } from './labels'
import '../catalogue/catalogue.css'
import { ShareWhatsApp } from '../updates/share'
import './programme.css'

type Schema = components['schemas']
type Section = typeof tabs[number][0]
type PublicData = Schema['ProgrammePage'] | Schema['ProgrammeView']
const api = createDirectoryClient()

export default function Programmes({id, section = 'overview', q, institution, after, initial}: {
  id?: string; section?: Section; q?: string; institution?: string; after?: string;
  initial?: {data?:PublicData;status:number};
}) {
  const bn = useSettings().language === 'bn'
  const t = (en:string, local:string) => bn ? local : en
  const [data, show] = useState(initial?.data)
  const [status, setStatus] = useState(initial?.status)
  const [retry, retryLoad] = useState(0)
  useEffect(()=>{
    if (initial && retry===0) return
    const controller = new AbortController()
    const signal = controller.signal
    const request = id
      ? api.GET('/v1/admissions/programmes/{id}', {signal, params:{path:{id}}})
      : api.GET('/v1/admissions/programmes', {signal, params:{query:{institution,q,after}}})
    request.then(({data,response})=>{
      if (!signal.aborted) { show(data); setStatus(response.status) }
    }).catch(()=>{ if (!signal.aborted) setStatus(503) })
    return ()=>controller.abort()
  },[id,q,institution,after,retry,initial])
  const title = data && 'programme' in data ? data.programme.title : t('University programmes','বিশ্ববিদ্যালয়ের প্রোগ্রাম')
  function listUrl(cursor?:string) {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (institution) params.set('institution', institution)
    if (cursor) params.set('after', cursor)
    return '/programmes?' + params
  }

  return <section className="catalogue programme wrap">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="cat-nav" aria-label={t('Programme navigation','প্রোগ্রাম নেভিগেশন')}>
      {id && <a href="/programmes">{t('All programmes','সব প্রোগ্রাম')}</a>}
      <a href={institution ? '/universities/' + encodeURIComponent(institution) : '/universities'}>{t('Universities','বিশ্ববিদ্যালয়')}</a>
    </nav>
    <h1>{title}</h1>
    {id && data && 'programme' in data && <><Favourite kind="programmes" id={id}/><ShareWhatsApp path={'/programmes/'+id} title={title}/></>}
    {!id && <form action="/programmes" className="cat-search">
      {institution && <input type="hidden" name="institution" value={institution}/>}
      <label>{t('Programme or department','প্রোগ্রাম বা বিভাগ')}<input type="search" name="q" maxLength={120} defaultValue={q}/></label>
      <button>{t('Search','খুঁজুন')}</button>
    </form>}
    {status === undefined && <p role="status">{t('Loading programmes…','প্রোগ্রাম লোড হচ্ছে…')}</p>}
    {status === 404 && <p role="alert">{t('This programme is unavailable.','এই প্রোগ্রামটি পাওয়া যায়নি।')}</p>}
    {status !== undefined && status !== 404 && !data && <div role="alert">
      <p>{t('The catalogue could not load.','ক্যাটালগ লোড করা যায়নি।')}</p>
      <button onClick={()=>{ setStatus(undefined); retryLoad(n=>n+1) }}>{t('Try again','আবার চেষ্টা করুন')}</button>
    </div>}
    {data && 'items' in data && <>
      {data.items.length === 0 ? <p>{t('No published programmes on this page.','এই পাতায় প্রকাশিত প্রোগ্রাম নেই।')}</p>
        : <ul className="cat-list">{data.items.map(row=><li key={row.id}>
          <span className="cat-code">{row.year}</span>
          <div><a href={'/programmes/'+row.id}>{row.title}</a><br/><small>{row.institution?.name} · {row.department.name}</small></div>
        </li>)}</ul>}
      {after && <a href={listUrl()}>{t('First page','প্রথম পৃষ্ঠা')}</a>}
      {data.next && <a className="cat-next" href={listUrl(data.next)}>{t('Next page','পরের পৃষ্ঠা')}</a>}
    </>}
    {data && 'programme' in data && <ProgrammeDetail data={data} section={section} bn={bn}/>}
  </section>
}

function Evidence({source,bn}: {source:Schema['Evidence']; bn:boolean}) {
  return <p className="cat-source"><a href={source.officialSource}>{bn?'অফিসিয়াল উৎস':'Official source'}</a>
    {' · '}<time dateTime={source.checkedOn}>{source.checkedOn}</time></p>
}

function ProgrammeDetail({data,section,bn}: {data:Schema['ProgrammeView']; section:Section; bn:boolean}) {
  const t = (a:string,b:string)=>bn?b:a
  const {draft,programme,dates}=data
  const [category,setCategory]=useState('')
  const [specialization,setSpecialization]=useState('')
  const [now]=useState(()=>Date.now())
  const categoryName=(code:string)=>draft.categories.find(c=>c.code===code)?.label ?? code
  const specializationName=(id:string)=>draft.specializations.find(s=>s.id===id)?.name ?? id
  const match=(code:string, specializationId?:string|null)=> (!category || code===category) &&
    (!specialization || !specializationId || specializationId===specialization)
  const fees=draft.fees.filter(f=>match(f.category))
  const rules=draft.rules.filter(r=>match(r.category,r.specializationId))
  const exceptions=draft.exceptions.filter(e=>match(e.category,e.specializationId))
  const roundDate=(id:string)=>dates.find(r=>r.id===id)?.cutoffUtc
  const rounds=draft.intakes.flatMap(i=>i.rounds.filter(r=>match(r.category)).map(r=>({intake:i,round:r})))
  const open=(r:Schema['RoundInput'], intake:Schema['IntakeInput'])=>{
    const cutoff=roundDate(r.id)
    return !intake.successor && !r.closed && (r.deadline.rolling || !!cutoff && Date.parse(cutoff)>=now)
  }
  const empty=<p>{t('No published records for this selection.','এই নির্বাচনের জন্য প্রকাশিত তথ্য নেই।')}</p>
  const label=(options:string[][],index:number)=>options[index]?.[bn?1:0] ?? String(index)
  const scope=(cat:string,special?:string|null)=>categoryName(cat)+(special?' · '+specializationName(special):'')
  const year=Number(draft.academicYearStart)
  return <>
    <p className="programme-byline">{programme.institution && <a href={'/universities/'+programme.institution.id}>{programme.institution.name}</a>}
      {' · '}{programme.department.name}{' · '}{year}–{year+1}</p>
    <a className="cat-source" href={`/me/tools?programme=${programme.id}`}>{t('Ask about this programme','প্রোগ্রাম সম্পর্কে জিজ্ঞাসা করুন')}</a>
    <a className="cat-source" href={`/tools/eligibility?programme=${programme.id}`}>{t('Check eligibility', 'যোগ্যতা যাচাই করুন')}</a>
    <nav className="programme-tabs" aria-label={t('Programme sections','প্রোগ্রামের বিভাগ')}>
      {tabs.map(([key,en,local])=><a key={key} href={'/programmes/'+programme.id+'/'+key}
        aria-current={key===section?'page':undefined}>{t(en,local)}</a>)}
    </nav>
    {['requirements','fees','intakes','apply'].includes(section) && <div className="programme-filters">
      <label>{t('Applicant category','আবেদনকারীর বিভাগ')}<select value={category} onChange={e=>setCategory(e.target.value)}>
        <option value="">{t('All categories','সব বিভাগ')}</option>
        {draft.categories.map(c=><option key={c.code} value={c.code}>{c.label}</option>)}
      </select></label>
      {section==='requirements' && draft.specializations.length>0 && <label>{t('Specialization','বিশেষায়ন')}
        <select value={specialization} onChange={e=>setSpecialization(e.target.value)}>
          <option value="">{t('All specializations','সব বিশেষায়ন')}</option>
          {draft.specializations.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>}
    </div>}
    <div className="cat-details">
      {section==='overview' && <>
        <dl><dt>{t('Degree level','ডিগ্রির স্তর')}</dt><dd>{label(levels,draft.level)}</dd>
          <dt>{t('Delivery','পাঠদানের ধরন')}</dt><dd>{label(modalities,draft.modality)}</dd>
          <dt>{t('Duration','সময়কাল')}</dt><dd>{draft.durationMonths} {t('months','মাস')}</dd>
          <dt>{t('Language','ভাষা')}</dt><dd>{draft.language}</dd>
          <dt>{t('Required credits','প্রয়োজনীয় ক্রেডিট')}</dt><dd>{draft.requiredCredits.amount} {draft.requiredCredits.system}</dd>
          <dt>{t('Field','বিষয়')}</dt><dd>{draft.field.name} ({draft.field.code})</dd></dl>
        {draft.specializations.length>0 && <section><h2>{t('Specializations','বিশেষায়ন')}</h2>
          <ul>{draft.specializations.map(s=><li key={s.id}>{s.name} · {s.field.name} ({s.field.code})</li>)}</ul></section>}
        <Evidence source={draft.source} bn={bn}/>
      </>}
      {section==='requirements' && <>
        <h2>{t('Department requirements','বিভাগের প্রয়োজনীয়তা')}</h2>
        {rules.length===0 && empty}
        {rules.map((r,i)=><section key={i}><h3>{label(ruleKinds,r.kind)}</h3>
          <p>{scope(r.category,r.specializationId)}</p><p>{r.wording}</p>
          {r.minimum!=null && <p>{t('Minimum','সর্বনিম্ন')} {r.minimum} {r.scale}</p>}
          {r.bands && <dl>{([
            ['listening','Listening','শোনা'],['reading','Reading','পড়া'],['writing','Writing','লেখা'],['speaking','Speaking','বলা']
          ] as const).map(([key,en,local])=>r.bands?.[key]!=null && <div key={key}><dt>{t(en,local)}</dt><dd>{r.bands[key]}</dd></div>)}</dl>}
          <Evidence source={r.source} bn={bn}/></section>)}
        <h2>{t('Exceptions','ব্যতিক্রম')}</h2>{exceptions.length===0 && empty}
        {exceptions.map((e,i)=><section key={i}><p>{scope(e.category,e.specializationId)}</p><p>{e.wording}</p>
          <Evidence source={e.source} bn={bn}/></section>)}
      </>}
      {section==='fees' && <><h2>{t('Tuition and fees','টিউশন ও ফি')}</h2>{fees.length===0 && empty}
        {fees.map((f,i)=><section key={i}><h3>{f.name}</h3><p>{categoryName(f.category)} · {f.basis}</p>
          <p>{f.amount==null ? t('Amount unconfirmed','পরিমাণ নিশ্চিত নয়') : f.currency+' '+f.amount}</p>
          <Evidence source={f.source} bn={bn}/></section>)}</>}
      {section==='intakes' && <><h2>{t('Intakes and rounds','ভর্তির পর্ব ও আহ্বান')}</h2>{rounds.length===0 && empty}
        {rounds.map(({intake,round})=><section key={round.id}><h3>{intake.name} · {round.name}</h3>
          <p>{categoryName(round.category)} · {intake.successor ? t('Superseded','প্রতিস্থাপিত') :
            open(round,intake) ? t('Listed call','তালিকাভুক্ত আহ্বান') : t('Closed','বন্ধ')}</p>
          <p>{round.deadline.rolling ? t('Rolling deadline','চলমান সময়সীমা') : round.deadline.localCutoff+' '+round.deadline.zoneId}
            {' · '}{round.deadline.wording}</p>
          <Evidence source={round.source} bn={bn}/></section>)}</>}
      {section==='apply' && <><h2>{t('Official application portals','অফিসিয়াল আবেদন পোর্টাল')}</h2>
        {!rounds.some(({intake,round})=>open(round,intake)) && empty}
        {rounds.filter(({intake,round})=>open(round,intake)).map(({intake,round})=><section key={round.id}>
          <h3>{intake.name} · {round.name}</h3><p>{categoryName(round.category)} · {round.deadline.wording}</p>
          <a href={round.portal}>{t('Check the official portal','অফিসিয়াল পোর্টাল দেখুন')}</a>
          <Evidence source={round.source} bn={bn}/></section>)}</>}
      {section==='evidence' && <><h2>{t('Programme source','প্রোগ্রামের উৎস')}</h2><Evidence source={draft.source} bn={bn}/>
        <p>{t('Published revision','প্রকাশিত সংস্করণ')} {programme.revision}</p>
        <RegisteredEvidence id={programme.id} revision={Number(programme.revision)} bn={bn}/>
        <ReportError id={programme.id} bn={bn}/></>}
    </div>
  </>
}

function RegisteredEvidence({id,revision,bn}: {id:string; revision:number; bn:boolean}) {
  const t=(a:string,b:string)=>bn?b:a
  const [evidence,setEvidence]=useState<Schema['ProgrammeEvidence'][]>()
  const [error,fail]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    api.GET('/v1/admissions/programmes/{id}/evidence',{signal:controller.signal,params:{path:{id},query:{revision}}})
      .then(({data})=>{
        if (!controller.signal.aborted) {
          if (Array.isArray(data)) setEvidence(data)
          else fail(true)
        }
      }).catch(()=>{if(!controller.signal.aborted) fail(true)})
    return ()=>controller.abort()
  },[id,revision])
  return <section>
    <h2>{t('Verified field evidence','যাচাইকৃত তথ্যের প্রমাণ')}</h2>
    {error ? <p role="alert">{t('Field evidence is unavailable.','তথ্যের প্রমাণ এখন পাওয়া যাচ্ছে না।')}</p> :
      !evidence ? <p role="status">{t('Loading field evidence…','তথ্যের প্রমাণ লোড হচ্ছে…')}</p> :
      evidence.length===0 ? <p>{t('No current registry evidence is linked to this revision.','এই সংস্করণে বর্তমান রেজিস্ট্রি প্রমাণ যুক্ত নেই।')}</p> :
      evidence.map(item=><section className="programme-evidence" key={item.fieldId}>
        <h3>{item.field}</h3><p>{item.value}</p>
        {item.freshness === 'stale' && <p className="evidence-attention">{t('Check with the official source. This evidence is overdue for review.', 'অফিসিয়াল উৎসে যাচাই করুন। এই প্রমাণের পুনর্যাচাইয়ের সময় পেরিয়েছে।')}</p>}
        {item.freshness === 'under-review' && <p className="evidence-attention">{t('Source under review. Last verified value shown.', 'উৎস পর্যালোচনাধীন। শেষ যাচাইকৃত মান দেখানো হচ্ছে।')}</p>}
        <p className="cat-source"><a href={item.url}>{item.pointer}</a>{' · '}
          <time dateTime={item.checkedOn}>{item.checkedOn}</time><br/>{item.attribution}</p>
        <details><summary>{t('Evidence record','প্রমাণের রেকর্ড')}</summary>
          <p>{t('Source revision','উৎসের সংস্করণ')} {item.sourceRevision}</p><code>{item.hash}</code>
        </details>
      </section>)}
  </section>
}

function ReportError({ id, bn }: { id: string; bn: boolean }) {
  const t = (en: string, local: string) => bn ? local : en
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setNotice('')
    try {
      const { data } = await api.GET('/v1/auth/csrf')
      if (!data) throw Error('csrf')
      const { response } = await api.POST('/v1/data-reports', {
        headers: { 'X-CSRF': data.token },
        body: { programmeId: id, area: String(fields.get('area')), description: String(fields.get('description')).trim() },
      })
      if (response.ok) {
        form.reset()
        setNotice(t('Report received for review.', 'প্রতিবেদন পর্যালোচনার জন্য গৃহীত হয়েছে।'))
      } else setNotice(response.status === 429 ? t('Report limit reached. Try again later.', 'প্রতিবেদনের সীমা শেষ। পরে আবার চেষ্টা করুন।') :
        t('The report could not be sent. Check the description and try again.', 'প্রতিবেদন পাঠানো যায়নি। বিবরণ দেখে আবার চেষ্টা করুন।'))
    } catch { setNotice(t('Connection failed. Try again.', 'সংযোগ ব্যর্থ। আবার চেষ্টা করুন।')) }
    finally { setBusy(false) }
  }
  return <details className="programme-report" id="report-error">
    <summary>{t('Report an error', 'ভুল জানান')}</summary>
    <form onSubmit={report}>
      <label>{t('Information to check', 'যে তথ্য যাচাই করতে হবে')}<select name="area">
        <option value="programme">{t('Programme details', 'প্রোগ্রামের বিবরণ')}</option>
        <option value="deadline">{t('Deadline', 'সময়সীমা')}</option>
        <option value="fees">{t('Fees', 'ফি')}</option>
        <option value="requirements">{t('Requirements', 'শর্ত')}</option>
        <option value="other">{t('Other', 'অন্যান্য')}</option>
      </select></label>
      <label>{t('Describe the issue', 'সমস্যার বিবরণ')}<textarea name="description" rows={4} minLength={10} maxLength={1000} required aria-describedby="report-privacy" /></label>
      <p id="report-privacy">{t('Keep personal information and application details out of the report.', 'প্রতিবেদনে ব্যক্তিগত তথ্য বা আবেদনের বিবরণ দেবেন না।')}</p>
      <button disabled={busy}>{t('Send report', 'প্রতিবেদন পাঠান')}</button>
      <p role="status">{busy ? t('Sending…', 'পাঠানো হচ্ছে…') : notice}</p>
    </form>
  </details>
}
