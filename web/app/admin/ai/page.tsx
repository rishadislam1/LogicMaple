'use client'
import {useState,useEffect,useEffectEvent} from 'react'
import {Brand} from '../../brand'
import {useRequest} from '../../tools/request'
import {Private} from '../../tools/private'
import {api,eligibilityHeaders} from '../../eligibility/client'
import type {Schema} from '../../articles/model'
import {useCopy} from '../../assessments/copy'

export default function Page(){
  return <main><Brand/><Private><Settings/></Private></main>
}

const path='/v1/admissions/tools/admin'
function Settings(){
  const t=useCopy()
  const {busy,run,status,say}=useRequest()
  const [data,set]=useState<Schema['ToolAdmin']>()
  const [draft,edit]=useState<Schema['ToolSettings']>()
  const [checks,report]=useState<Schema['ToolEvaluation'][]>([])
  const load=useEffectEvent(()=>{void run(async signal=>{
    const res=await api.GET(path,{signal})
    if(!res.data)throw res.response.status
    set(res.data);edit(res.data.current)
  })})
  useEffect(()=>{load()},[])
  const title=t('Student tool settings','শিক্ষার্থী টুল সেটিংস')
  return <><title>{title+' | LogicMaple'}</title><h1>{title}</h1>{status}
    {data&&draft&&<>
      <p>UTC · {data.requests} {t('requests','অনুরোধ')} · {data.units} {t('characters today','অক্ষর আজ')} · {data.provider?t('Provider registered','সেবা নিবন্ধিত'):t('Local only','শুধু স্থানীয়')}</p>
      <form onSubmit={e=>{
        e.preventDefault()
        void run(async signal=>{
          const res=await api.POST(path,{signal,headers:await eligibilityHeaders(),body:{...draft,daily:Number(draft.daily),budget:Number(draft.budget)}})
          if(!res.data)throw res.response.status
          set(res.data);edit(res.data.current);report([]);say(t('Version saved','সংস্করণ সংরক্ষিত'))
        })
      }}>
        <fieldset disabled={busy}><legend>v{draft.version}</legend>
          <label><input type="checkbox" checked={draft.enabled} onChange={e=>edit({...draft,enabled:e.target.checked})}/> {t('Enable tools (clear and save to stop all tools)','টুল চালু রাখুন (বন্ধ করতে টিক সরিয়ে সংরক্ষণ করুন)')}</label>
          <label><input type="checkbox" checked={draft.external} onChange={e=>edit({...draft,external:e.target.checked})}/> {t('Allow external ranking with consent','সম্মতিতে বাহ্যিক র‍্যাঙ্কিং')}</label>
          <label>{t('Daily runs per member','সদস্যপ্রতি দৈনিক সীমা')}<input type="number" required min={0} max={1000} value={draft.daily} onChange={e=>edit({...draft,daily:e.target.value})}/></label>
          <label>{t('Global daily input characters','দৈনিক মোট অক্ষর')}<input type="number" required min={0} max={100000000} value={draft.budget} onChange={e=>edit({...draft,budget:e.target.value})}/></label>
          {data.available.map(f=><label key={f}><input type="checkbox" checked={draft.features.includes(f)} onChange={e=>edit({...draft,features:e.target.checked?[...draft.features,f]:draft.features.filter(x=>x!==f)})}/> {f}</label>)}
          <label>{t('Ranking prompt','র‍্যাঙ্কিং নির্দেশনা')}<textarea required maxLength={500} value={draft.prompt} onChange={e=>{edit({...draft,prompt:e.target.value});report([])}}/></label>
          <button type="button" onClick={()=>void run(async signal=>{
            const res=await api.POST('/v1/admissions/tools/admin/evaluate',{signal,headers:await eligibilityHeaders(),body:draft.prompt})
            if(!res.data)throw res.response.status
            report(res.data)
          })}>{t('Evaluate locally','স্থানীয় মূল্যায়ন')}</button>
          <ul aria-live="polite">{checks.map(c=><li key={c.test}>{c.test} · {c.passed?'Pass':'Fail'}</li>)}</ul>
          <button>{t('Save new version','নতুন সংস্করণ সংরক্ষণ')}</button>
        </fieldset>
      </form>
      <h2>{t('Saved versions','সংরক্ষিত সংস্করণ')}</h2>
      {data.versions.map(v=><article key={v.version}><p>v{v.version} · {v.prompt}</p>
        <button disabled={busy} onClick={()=>{edit({...v,version:data.current.version});report([]);say(t('Review and save above','উপরে যাচাই করে সংরক্ষণ করুন'))}}>{t('Load settings','সেটিংস লোড করুন')} v{v.version}</button>
      </article>)}
    </>}
  </>
}
