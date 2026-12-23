'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {Brand} from '../brand'
import {useSettings} from '../store'
import {api,eligibilityHeaders} from '../eligibility/client'
import {onForget} from '../me/reading/session'
import type {Schema} from '../articles/model'
import {deliveryStates,topics} from './copy'
import './updates.css'

const root='/v1/notifications/admin'
const blank={english:'',bangla:'',path:'/articles'}
export function NotificationAdmin(){
  const bn=useSettings().language==='bn'
  const at=bn?1:0
  const t=(en:string,local:string)=>bn?local:en
  const [query,filter]=useState({state:'',page:0})
  const [log,setLog]=useState<Schema['MailLog']>()
  const [kinds,setKinds]=useState<Schema['MailTemplate'][]>([])
  const [news,setNews]=useState<Schema['NewsEntry'][]>([])
  const [status,code]=useState(0)
  const [version,reload]=useState(0)
  const [choice,choose]=useState({kind:'programme-changed',language:'en'})
  const [sample,show]=useState<Schema['MailPreview']>()
  const [draft,write]=useState(blank)
  const [preview,check]=useState<Schema['NewsPreview']&{id:string}>()
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    const clear=onForget(()=>{controller.abort();setLog(undefined);setNews([]);code(401)})
    api.GET(`${root}/log`,{signal,cache:'no-store',params:{query:{state:query.state||undefined,page:query.page}}}).then(r=>{if(!signal.aborted){setLog(r.data);code(r.response.status)}}).catch(()=>{if(!signal.aborted)code(503)})
    api.GET(`${root}/templates`,{signal}).then(r=>{if(!signal.aborted&&r.data)setKinds(r.data)}).catch(()=>{})
    api.GET(`${root}/news`,{signal,cache:'no-store'}).then(r=>{if(!signal.aborted&&r.data)setNews(r.data)}).catch(()=>{})
    return ()=>{controller.abort();clear()}
  },[query,version])
  useEffect(()=>{
    const controller=new AbortController()
    api.GET(`${root}/templates/{kind}`,{signal:controller.signal,params:{path:{kind:choice.kind},query:{language:choice.language}}})
      .then(r=>{if(!controller.signal.aborted)show(r.data)}).catch(()=>{if(!controller.signal.aborted)show(undefined)})
    return ()=>controller.abort()
  },[choice,version])
  function edit(next:Partial<typeof blank>){write({...draft,...next});check(undefined);say('')}
  async function submit(e:FormEvent){
    e.preventDefault()
    if(busy)return
    const send=preview
    if(send&&!confirm(t(`Send this news to ${send.audience} members who chose news?`,`খবর বেছে নেওয়া ${send.audience} জন সদস্যকে পাঠাবেন?`)))return
    lock(true);say('')
    try{
      const headers=await eligibilityHeaders()
      const body={id:send?.id??crypto.randomUUID(),...draft}
      if(send){
        const r=await api.POST(`${root}/news`,{headers,body})
        if(!r.response.ok)throw r.response
        write(blank);check(undefined);say(t('News queued.','খবর পাঠানোর তালিকায় যোগ হয়েছে।'));reload(n=>n+1)
      }else{
        const r=await api.POST(`${root}/news/preview`,{headers,body})
        if(!r.data)throw r.response
        check({...r.data,id:body.id})
      }
    }catch(error){say(error instanceof Response&&error.status===400?t('Write both languages and choose a public page.','দুই ভাষায় লিখুন ও একটি প্রকাশ্য পাতা দিন।'):t('Request failed. Try again.','অনুরোধ ব্যর্থ। আবার চেষ্টা করুন।'))}
    finally{lock(false)}
  }
  const number=(value:number|string)=>Number(value).toLocaleString(bn?'bn':'en')
  const when=(value:string)=>new Date(value).toLocaleString(bn?'bn':'en',{dateStyle:'medium',timeStyle:'short'})
  const label=(kind:string)=>(topics[kinds.find(k=>k.kind===kind)?.topic??'']?.[at]??'')+' · '+kind
  const mail=(m:Schema['MailPreview'],name:string)=><><h3>{m.subject}</h3><p className="meta">{t('Plain text','সাধারণ লেখা')}</p><pre>{m.text}</pre>
    <p className="meta">HTML</p><iframe title={name} sandbox="" srcDoc={m.html}/></>
  return <main className="updates"><title>Notifications | LogicMaple</title><Brand/>
    <h1>{t('Notification delivery','বিজ্ঞপ্তি বিতরণ')}</h1><nav aria-label={t('Administration','প্রশাসন')}><a href="/admin">{t('Admin workspace','প্রশাসন')}</a></nav>
    {!status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:status===401?<p role="alert"><a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a></p>:
    status===403?<p role="alert">{t('Access denied. An administrator or owner with MFA can open this page.','অনুমতি নেই। এমএফএসহ প্রশাসক বা মালিক এই পাতা খুলতে পারেন।')}</p>:
    !log?<p role="alert">{t('Could not load.','লোড করা যায়নি।')} <button onClick={()=>{code(0);reload(n=>n+1)}}>{t('Try again','আবার চেষ্টা করুন')}</button></p>:<>
      <h2>{t('Email in the last 30 days','গত ৩০ দিনের ইমেইল')}</h2>
      <dl className="totals">{['sent','pending','failed','bounced','complained','cancelled'].map(k=><div key={k}><dt>{deliveryStates[k][at]}</dt><dd>{number(log.totals[k]??0)}</dd></div>)}
        <div><dt>{t('Opted in now','এখন চালু')}</dt><dd>{number(log.optedIn)}</dd></div><div><dt>{t('Opted out','বন্ধ করেছেন')}</dt><dd>{number(log.optOuts)}</dd></div>
        <div><dt>{t('Paused after bounce or complaint','ফেরত বা অভিযোগে বন্ধ')}</dt><dd>{number(log.suppressed)}</dd></div></dl>
      <h2>{t('Delivery log','বিতরণের তালিকা')}</h2>
      <label>{t('Status','অবস্থা')}<select value={query.state} onChange={e=>filter({state:e.target.value,page:0})}><option value="">{t('All','সব')}</option>
        {Object.entries(deliveryStates).map(([k,v])=><option key={k} value={k}>{v[at]}</option>)}</select></label>
      {!log.items.length&&<p>{query.state?t('No deliveries match this status.','এই অবস্থায় কিছু নেই।'):t('No email deliveries yet.','এখনও কোনো ইমেইল নেই।')}</p>}
      <ul className="list">{log.items.map(({mail:m,member})=><li key={m.id}><strong>{deliveryStates[m.state]?.[at]??m.state}</strong>{m.reason&&<> · {m.reason}</>}
        <p className="meta">{t('Member','সদস্য')} {member} · {number(m.notices)} {t('updates','আপডেট')} · {t('Attempts','চেষ্টা')}: {number(m.attempts)}</p><time dateTime={m.created}>{when(m.created)}</time></li>)}</ul>
      <div className="row">{query.page>0&&<button className="quiet" onClick={()=>filter({...query,page:query.page-1})}>{t('Previous','আগের')}</button>}
        {log.more&&<button className="quiet" onClick={()=>filter({...query,page:query.page+1})}>{t('Next','পরের')}</button>}</div>
      <h2>{t('Templates','টেমপ্লেট')}</h2>
      <div className="fields"><label>{t('Message','বার্তা')}<select value={choice.kind} onChange={e=>choose({...choice,kind:e.target.value})}>{kinds.map(k=><option key={k.kind} value={k.kind}>{label(k.kind)}</option>)}</select></label>
        <label>{t('Language','ভাষা')}<select value={choice.language} onChange={e=>choose({...choice,language:e.target.value})}><option value="en">English</option><option value="bn">বাংলা</option></select></label></div>
      <p>{t('Sample values. Messages use no images, so blocking them hides nothing.','নমুনা তথ্য। বার্তায় ছবি নেই, তাই ছবি বন্ধ থাকলেও সব পড়া যায়।')}</p>
      {sample?mail(sample,t('Template preview','টেমপ্লেটের নমুনা')):<p role="status">{t('Preview unavailable','নমুনা পাওয়া যায়নি')}</p>}
      <h2>{t('Send news','খবর পাঠান')}</h2>
      <p>{t('News reaches only members who turned it on.','যাঁরা চালু করেছেন শুধু তাঁরাই খবর পান।')}</p>
      <form onSubmit={submit}><div className="fields">
        <label>{t('English headline','ইংরেজি শিরোনাম')}<input required maxLength={160} lang="en" value={draft.english} onChange={e=>edit({english:e.target.value})}/></label>
        <label>{t('Bangla headline','বাংলা শিরোনাম')}<input required maxLength={160} lang="bn" value={draft.bangla} onChange={e=>edit({bangla:e.target.value})}/></label>
        <label>{t('Public page','প্রকাশ্য পাতা')}<input required maxLength={200} value={draft.path} onChange={e=>edit({path:e.target.value})}/></label></div>
        {preview&&<div className="notice"><p>{t('Audience','প্রাপক')}: {number(preview.audience)} · {t('by email','ইমেইলে')}: {number(preview.emailAudience)}</p>
          {mail(preview.english,'English')}{mail(preview.bangla,'বাংলা')}</div>}
        <button disabled={busy||!!preview&&Number(preview.audience)===0}>{preview?t('Send news','খবর পাঠান'):t('Preview news','খবরের নমুনা দেখুন')}</button></form>
      {news.length>0&&<ul className="list">{news.map(n=><li key={n.id}><strong>{n.english}</strong><p className="meta">{n.path} · {n.state==='sent'?t('Reached','পেয়েছেন')+' '+number(n.reached):t('Queued','অপেক্ষমাণ')}</p><time dateTime={n.created}>{when(n.created)}</time></li>)}</ul>}
      <p role="status">{busy?t('Working…','কাজ চলছে…'):message}</p>
    </>}
  </main>
}
