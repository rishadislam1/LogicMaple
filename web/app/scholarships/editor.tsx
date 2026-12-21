'use client'

import { useState, useEffect, type FormEvent } from 'react'
import { Brand } from '../brand'
import { useSettings } from '../store'
import { api, eligibilityHeaders } from '../eligibility/client'
import { Fields } from '../catalogue/fields'
import { blank, type Model } from '../catalogue/field-model'
import { awardFields, type Schema, type T } from './model'
import '../catalogue/catalogue.css'
import './awards.css'

const path = '/v1/admissions/admin/scholarships'
const fresh = ():Model=>({...blank(awardFields(false)),programmes:[]})

export function AwardEditor() {
  const bn = useSettings().language==='bn'
  const t:T = (en,local)=>bn?local:en
  const [query,search]=useState({q:'',page:0})
  const [page,list]=useState<Schema['AwardPage']>()
  const [status,set]=useState(0)
  const [model,change]=useState<Model>(fresh)
  const [item,select]=useState<Schema['AwardView']>()
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const [options,offer]=useState<Schema['ProgrammeRow'][]>([])
  const [evidence,inspect]=useState<Schema['ProgrammeEvidence'][]>()
  const ids=model.programmes as string[]
  useEffect(()=>{
    let active=true
    api.GET(path,{params:{query}}).then(({data,response})=>{
      if(active){list(data);set(response.status)}
    }).catch(()=>{if(active)set(503)})
    return ()=>{active=false}
  },[query])
  function edit(value?:Schema['AwardView']) {
    select(value)
    change(value ? value.details as unknown as Model : fresh())
    say('')
    inspect(undefined)
    offer([])
  }
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const action=(event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft'
    if(action!=='draft' && !confirm(t('Change public availability of this award?','বৃত্তির প্রকাশনা পরিবর্তন করবেন?'))) return
    lock(true)
    say('')
    try {
      const {data,response}=await api.POST(path,{headers:await eligibilityHeaders(),body:{
        id:item?.id??null,revision:item?.revision??0,action,details:model as unknown as Schema['AwardDetails'],
      }})
      if(response.status===403){say(t('Reviewer permission required.','পর্যালোচকের অনুমতি প্রয়োজন।'));return}
      if(response.status===409){say(t('Another revision exists. Reload first.','নতুন সংস্করণ আছে। আবার লোড করুন।'));return}
      if(!data)throw Error()
      edit(data)
      search({...query,page:0})
      say(t('Award revision saved.','বৃত্তির সংস্করণ সংরক্ষিত।'))
    } catch {say(t('Check fields, source, funding, dates, currency and programme cycle. Retry.',
      'উৎস, সুবিধা, তারিখ, মুদ্রা ও শিক্ষাবর্ষ যাচাই করে আবার চেষ্টা করুন।'))}
    finally{lock(false)}
  }
  async function find(q:string) {
    lock(true)
    say('')
    try {
      const {data}=await api.GET('/v1/admissions/programmes',{params:{query:{q}}})
      if(!data)throw Error()
      offer(data.items)
      if(!data.items.length)say(t('No programmes found.','প্রোগ্রাম পাওয়া যায়নি।'))
    } catch {say(t('Programme search failed. Retry.','আবার খুঁজুন।'))}
    finally{lock(false)}
  }
  async function sources(row:Schema['ProgrammeRow']) {
    lock(true)
    say('')
    inspect(undefined)
    try {
      const {data}=await api.GET('/v1/admissions/programmes/{id}/evidence',{params:{path:{id:row.id},query:{revision:Number(row.revision)}}})
      if(!data)throw Error()
      inspect(data.filter(v=>v.category==='scholarships'))
    } catch {say(t('Evidence unavailable. Retry.','তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।'))}
    finally{lock(false)}
  }
  return <main className="catalogue wrap awards cat-admin">
    <nav className="cat-nav"><Brand/><a href="/admin/admissions/programmes">{t('Programmes','প্রোগ্রাম')}</a>
      <a href="/scholarships">{t('Public catalogue','প্রকাশিত তালিকা')}</a></nav>
    <h1>{t('Scholarship editor','বৃত্তি সম্পাদক')}</h1>
    {!status ? <p role="status">{t('Loading…','লোড হচ্ছে…')}</p> : [401,403].includes(status) ?
      <p role="alert">{t('Staff access required.','কর্মীর অনুমতি প্রয়োজন।')}</p> : !page ?
      <button onClick={()=>search({...query})}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button> : <>
      <form className="cat-search" onSubmit={e=>{e.preventDefault();search({q:String(new FormData(e.currentTarget).get('q')),page:0})}}>
        <label>{t('Award name','বৃত্তির নাম')}<input name="q" type="search" maxLength={200}/></label>
        <button>{t('Search','খুঁজুন')}</button>
        <button type="button" disabled={busy} onClick={()=>edit()}>{t('New award','নতুন বৃত্তি')}</button>
      </form>
      {!page.items.length && <p>{t('No awards found.','বৃত্তি নেই।')}</p>}
      <ul className="cat-list">{page.items.map(a=><li key={a.id}>
        <span>{a.details.title} · {a.details.provider.name} · {a.action} · v{a.revision}</span>
        <button disabled={busy} onClick={()=>edit(a)}>{t('Edit','সম্পাদনা')} {a.details.title}</button>
        {a.action==='publish' && <a href={'/scholarships/'+a.id}>{t('View','দেখুন')}</a>}
      </li>)}</ul>
      <div className="cat-buttons">
        {query.page>0 && <button onClick={()=>search({...query,page:query.page-1})}>{t('Previous','আগের')}</button>}
        {(query.page+1)*12<Number(page.total) && <button onClick={()=>search({...query,page:query.page+1})}>{t('Next','পরের')}</button>}
      </div>
      <h2>{item?.details.title ?? t('Create an award','বৃত্তি তৈরি করুন')}</h2>
      <form className="cat-search" onSubmit={e=>{e.preventDefault();void find(String(new FormData(e.currentTarget).get('programme')))}} >
        <label>{t('Find a published programme','প্রকাশিত প্রোগ্রাম খুঁজুন')}<input name="programme" type="search" maxLength={100}/></label>
        <button disabled={busy}>{t('Find','খুঁজুন')}</button>
      </form>
      {options.map(row=><div key={row.id} className="cat-buttons">
        <span>{row.title} · {row.year} · {row.institution?.name}</span>
        <button disabled={busy||ids.includes(row.id)} onClick={()=>change({...model,programmes:[...ids,row.id]})}>{t('Link programme','প্রোগ্রাম যোগ করুন')}</button>
        <button disabled={busy} onClick={()=>void sources(row)}>{t('Review scholarship evidence','বৃত্তির প্রমাণ দেখুন')}</button>
      </div>)}
      {evidence && !evidence.length && <p>{t('No reviewed scholarship evidence for this revision.','এই সংস্করণে যাচাইকৃত প্রমাণ নেই।')}</p>}
      {evidence?.map(v=><p key={v.fieldId}><a href={v.url} rel="noreferrer">{v.field}</a> · {v.value} · {v.checkedOn} · {v.freshness} · {v.attribution}</p>)}
      {ids.map(id=><div key={id} className="cat-buttons"><a href={'/programmes/'+id}>{options.find(r=>r.id===id)?.title??id}</a>
        <button disabled={busy} onClick={()=>change({...model,programmes:ids.filter(v=>v!==id)})}>{t('Unlink','সরান')}</button></div>)}
      <p role="status">{message}</p>
      <form className="cat-edit" onSubmit={save}>
        <fieldset disabled={busy}><legend>{t('Award details','বৃত্তির বিবরণ')}</legend>
          <Fields schema={awardFields(bn)} model={model} onChange={change} bn={bn}/>
        </fieldset>
        <div className="cat-buttons">
          <button disabled={busy} value="draft">{t('Save draft','খসড়া রাখুন')}</button>
          <button disabled={busy} value="publish">{item?.action==='archive'?t('Restore and publish','পুনঃপ্রকাশ'):t('Publish','প্রকাশ')}</button>
          {item && item.action!=='archive' && <button disabled={busy} value="archive" formNoValidate>{t('Archive','আর্কাইভ')}</button>}
        </div>
        <p>{message}</p>
      </form>
    </>}
  </main>
}
