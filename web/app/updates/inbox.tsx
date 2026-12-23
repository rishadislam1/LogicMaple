'use client'
import {useEffect,useState} from 'react'
import {useSettings} from '../store'
import {api} from '../eligibility/client'
import {linkText,useMarkReadMutation,useRealtime,type Notice} from '../realtime'
import {onForget} from '../me/reading/session'
import {describe,topics} from './copy'
import './updates.css'

type Page={items:Notice[];unread:number;more:boolean}
export function Inbox(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const {seen,links}=useRealtime()
  const [filter,choose]=useState({topic:'',unread:false})
  const [data,set]=useState<Page>()
  const [status,code]=useState(0)
  const [busy,lock]=useState(false)
  const [failed,fail]=useState(false)
  const [version,reload]=useState(0)
  const [mark,marking]=useMarkReadMutation()
  const load=async(before:number|undefined,signal?:AbortSignal)=>{
    const r=await api.GET('/v1/notifications',{signal,cache:'no-store',params:{query:{limit:20,before,topic:filter.topic||undefined,unread:filter.unread||undefined}}})
    return {status:r.response.status,page:r.data&&{items:r.data.items.map(n=>({...n,seq:Number(n.seq)})),unread:Number(r.data.unread),more:!!r.data.more}}
  }
  // A live signal or a reconnect changes "seen", which reloads the first page.
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    const clear=onForget(()=>{controller.abort();set(undefined);code(401)})
    load(undefined,signal).then(r=>{if(!signal.aborted){set(r.page);code(r.status)}}).catch(()=>{if(!signal.aborted)code(503)})
    return ()=>{controller.abort();clear()}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[filter,seen,version])
  async function older(){
    if(!data)return
    lock(true);fail(false)
    try{
      const r=await load(data.items.at(-1)?.seq)
      if(r.page)set({...r.page,items:[...data.items,...r.page.items.filter(n=>!data.items.some(x=>x.id===n.id))]})
      else fail(true)
    }catch{fail(true)}finally{lock(false)}
  }
  async function read(id:string){
    fail(false)
    const r=await mark(id)
    if('error' in r)fail(true)
    else reload(n=>n+1)
  }
  const filtered=!!filter.topic||filter.unread
  const when=(value:string)=>new Date(value).toLocaleString(bn?'bn':'en',{dateStyle:'medium',timeStyle:'short'})
  return <section className="updates">
    <title>{t('Inbox','ইনবক্স')+' | LogicMaple'}</title>
    <h1>{t('Inbox','ইনবক্স')}</h1>
    <nav aria-label={t('Notifications','বিজ্ঞপ্তি')}><a href="/me/settings/notifications">{t('Notification settings','বিজ্ঞপ্তি সেটিংস')}</a></nav>
    {status===401?<p role="alert">{t('Sign in to read your updates.','আপডেট পড়তে সাইন ইন করুন।')} <a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a></p>:<>
    <p className="meta" role="status">{linkText(links.notifications,bn)}</p>
    <div className="fields">
      <label>{t('Topic','বিষয়')}<select value={filter.topic} onChange={e=>choose({...filter,topic:e.target.value})}>
        <option value="">{t('All topics','সব বিষয়')}</option>{Object.entries(topics).map(([k,v])=><option key={k} value={k}>{v[bn?1:0]}</option>)}</select></label>
      <label className="row"><input type="checkbox" checked={filter.unread} onChange={e=>choose({...filter,unread:e.target.checked})}/>{t('Unread only','শুধু অপঠিত')}</label>
    </div>
    {failed&&<p role="alert">{t('Could not update. Try again.','হালনাগাদ করা যায়নি। আবার চেষ্টা করুন।')}</p>}
    {!status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:!data||status>=400?<p role="alert">{t('Your inbox could not be loaded.','ইনবক্স লোড করা যায়নি।')} <button onClick={()=>{code(0);reload(n=>n+1)}}>{t('Try again','আবার চেষ্টা করুন')}</button></p>:<>
      {data.unread>0&&<button className="quiet" disabled={marking.isLoading} onClick={()=>read('all')}>{t('Mark all as read','সব পঠিত করুন')} · {data.unread.toLocaleString(bn?'bn':'en')}</button>}
      {!data.items.length&&<p>{filtered?t('No updates match these filters.','এই ফিল্টারে কোনো আপডেট নেই।'):t('No updates yet. Save a programme, track a deadline or follow a channel to hear about changes.','এখনও কোনো আপডেট নেই। পরিবর্তন জানতে প্রোগ্রাম সংরক্ষণ, সময়সীমা অনুসরণ বা চ্যানেল অনুসরণ করুন।')}</p>}
      <ul className="list">{data.items.map(n=>{
        const item=describe(n,bn)
        return <li key={n.id} data-read={n.read}>
          <strong>{!n.read&&<span className="sr">{t('Unread: ','অপঠিত: ')}</span>}{item.text}</strong>
          {item.title&&<p>{item.title}</p>}{item.changes&&<p>{t('Changed','পরিবর্তন')}: {item.changes}</p>}
          <time dateTime={n.created}>{when(n.created)}</time>
          <div className="row"><a href={item.href}>{item.action}</a>{!n.read&&<button className="quiet" disabled={marking.isLoading} onClick={()=>read(n.id)}>{t('Mark read','পঠিত করুন')}</button>}</div>
        </li>})}</ul>
      {data.more&&<button className="quiet" disabled={busy} onClick={older}>{t('Show older updates','আগের আপডেট দেখুন')}</button>}
    </>}</>}
  </section>
}
