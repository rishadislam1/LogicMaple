import {useState} from 'react'
import {api} from '../../eligibility/client'
import {blank,type Plan,type Schema,type T} from './model'

export function Target({t,choose}:{t:T,choose:(p:Plan)=>void}){
  const [q,query]=useState('')
  const [rows,set]=useState<Schema['ProgrammeRow'][]>()
  const [draft,show]=useState<Schema['ProgrammeView']>()
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  async function find(id?:string){
    lock(true);say('');show(undefined)
    try{
      if(id){
        const {data}=await api.GET('/v1/admissions/programmes/{id}',{params:{path:{id}}})
        if(!data)throw Error()
        show(data)
      }else{
        const {data}=await api.GET('/v1/admissions/programmes',{params:{query:{q}}})
        if(!data)throw Error()
        set(data.items)
      }
    }catch{say(t('Search unavailable. Retry.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  const rounds=draft?.draft.intakes.filter(i=>!i.successor).flatMap(i=>i.rounds.filter(r=>!r.closed).map(r=>({i,r})))
  return <details className="plan-search"><summary>{t('Add a programme or custom target','প্রোগ্রাম বা নিজস্ব লক্ষ্য যোগ করুন')}</summary>
    <form className="cat-search" onSubmit={e=>{e.preventDefault();find()}}>
      <label>{t('Programme title','প্রোগ্রামের নাম')}<input value={q} onChange={e=>query(e.target.value)} required maxLength={100}/></label>
      <button disabled={busy}>{t('Find programmes','প্রোগ্রাম খুঁজুন')}</button>
      <button type="button" onClick={()=>choose(blank())}>{t('Custom target','নিজস্ব লক্ষ্য')}</button>
    </form>
    <p role="status">{busy?t('Loading…','লোড হচ্ছে…'):message}</p>
    {rows?.length===0&&<p>{t('No matches','মিল নেই')}</p>}
    {rows?.map(row=><p key={row.id}><button disabled={busy} onClick={()=>find(row.id)}>{row.title} · {row.institution?.name} · {row.year}</button></p>)}
    {draft&&<h2>{draft.draft.title}</h2>}
    {rounds?.length===0&&<p>{t('No current rounds','বর্তমান পর্ব নেই')}</p>}
    {draft&&rounds?.map(({i,r})=><p key={r.id}><button onClick={()=>choose({...blank(),programme:draft.programme.id,
      round:r.id,target:draft.draft.title,intake:i.name+' · '+r.name,apply:r.portal,deadline:r.deadline.localCutoff?.slice(0,10)??null})}>
      {i.name} · {r.name} · {r.category}</button> {r.deadline.wording} {r.deadline.zoneId}</p>)}
  </details>
}
