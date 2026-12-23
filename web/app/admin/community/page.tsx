'use client'
import {useEffect,useRef,useState} from 'react'
import {Brand} from '../../brand'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {useCopy} from '../../assessments/copy'
import type {Schema} from '../../articles/model'
import {onForget} from '../../me/reading/session'
import '../../community/community.css'

const endpoint='/v1/community/queue'
export default function CommunityAdmin(){
  const t=useCopy()
  const [query,filter]=useState({search:'',state:'',page:0})
  const [data,set]=useState<Schema['QueuePage']>()
  const [status,code]=useState(0)
  const [busy,lock]=useState(false)
  const session=useRef<AbortSignal|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    const signal=controller.signal
    session.current=signal
    const clear=onForget(()=>{controller.abort();set(undefined);code(401)})
    api.GET(endpoint,{signal,params:{query},cache:'no-store'}).then(r=>{
      if(!signal.aborted){set(r.data);code(r.response.status)}
    }).catch(()=>{if(!signal.aborted){set(undefined);code(503)}})
    return ()=>{controller.abort();clear()}
  },[query])
  async function decide(row:Schema['QueueEntry'],form:HTMLFormElement){
    const signal=session.current
    if(!signal||signal.aborted||busy||!confirm(t('Record this moderation decision?','এই সিদ্ধান্ত সংরক্ষণ করবেন?')))return
    const input=new FormData(form)
    lock(true)
    try{
      const r=await api.POST(endpoint,{signal,headers:await eligibilityHeaders(),body:{
        post:row.id,revision:row.revision,action:String(input.get('action')),reason:String(input.get('reason')),remove:String(input.get('remove'))}})
      if(signal.aborted)return
      code(r.response.status)
      if(r.response.ok)filter({...query})
      else if([401,403].includes(r.response.status))set(undefined)
    }catch{if(!signal.aborted)code(503)}finally{lock(false)}
  }
  return <main className="community"><Brand/><title>Community moderation | LogicMaple</title>
    <h1>{t('Community moderation','আলোচনা পর্যালোচনা')}</h1>
    <a href="/policies/community">{t('Community guidelines','আলোচনার নিয়ম')}</a>
    <form onSubmit={e=>{e.preventDefault();const fields=new FormData(e.currentTarget);filter({search:String(fields.get('search')),state:String(fields.get('state')),page:0})}}>
      <label>{t('Search text or type','লেখা বা ধরন')}<input name="search" maxLength={100}/></label>
      <label>{t('Status','অবস্থা')}<select name="state"><option value="">{t('Needs review','পর্যালোচনা প্রয়োজন')}</option>
        {['pending','reported','appealed','approved','rejected','resolved','blocked'].map(s=><option key={s}>{s}</option>)}</select></label>
      <button>{t('Search','খুঁজুন')}</button>
    </form>
    <p role="status">{!status?t('Loading…','লোড হচ্ছে…'):[401,403].includes(status)?t('Access denied','অনুমতি নেই'):
      status>=400?t('Check the decision or reload the queue.','তথ্য যাচাই করুন।'):!data?.items.length?t('Queue empty','তালিকা খালি'):''}</p>
    {data?.items.map(r=><article key={r.id+r.revision}>
      <h2>{r.kind} · {r.state}</h2><small>{r.topic}</small>
      <p>{r.text}</p>
      {r.reports.map((reason,i)=><p key={i}>{t('Report','রিপোর্ট')} · {reason}</p>)}
      <details><summary>{t('Decision history','সিদ্ধান্তের ইতিহাস')}</summary>
        {r.history.map((h,i)=><p key={i}>{new Date(h.created).toLocaleString()} · {h.action} · {h.reason}</p>)}</details>
      <form onSubmit={e=>{e.preventDefault();void decide(r,e.currentTarget)}}>
        <label>{t('Decision','সিদ্ধান্ত')}<select name="action" required defaultValue="">
          <option value="">—</option>
          {r.state!=='withdrawn'&&<>
            {r.kind==='correction'?<option value="resolve">{t('Resolve privately','ব্যক্তিগতভাবে সমাধান')}</option>:
              !r.blocked&&['pending','reported','appealed'].includes(r.state)&&<option value="approve">{t('Approve','অনুমোদন')}</option>}
            <option value="reject">{t('Reject','প্রত্যাখ্যান')}</option>
            {r.kind!=='experience'&&<option value="redact">{t('Redact and review again','মুছে পুনর্বিবেচনা')}</option>}
          </>}
          <option value={r.blocked?'unblock':'block'}>{r.blocked?t('Unblock author','বাধা সরান'):t('Block author across discussions','লেখককে ব্লক করুন')}</option>
        </select></label>
        <label>{t('Exact text to redact, if applicable','যে অংশ মুছবেন')}<input name="remove" maxLength={1000}/></label>
        <label>{t('Reason without personal details','কারণ')}<textarea required minLength={2} name="reason" maxLength={1000}/></label>
        <button disabled={busy}>{t('Record decision','সিদ্ধান্ত সংরক্ষণ')}</button>
      </form>
    </article>)}
    {query.page>0&&<button onClick={()=>filter({...query,page:query.page-1})}>{t('Previous','আগের')}</button>}
    {data?.more&&<button onClick={()=>filter({...query,page:query.page+1})}>{t('Next','পরের')}</button>}
  </main>
}
