'use client'

import {useEffect,useState} from 'react'
import {useSettings} from '../store'
import {Brand} from '../brand'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {components} from '../api/schema'
import {Editor} from './editor'
import '../catalogue/catalogue.css'
import './calendar.css'

type Item=components['schemas']['CalendarItem']
const route='/v1/admissions/deadlines'
const download='/api'+route+'/export.ics?'
const day=86400000
function timing(i:Item,now:number){
  const d=i.details
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:d.zone}).format(now)
  const days=d.closes?(Date.parse(d.closes)-Date.parse(today))/day:null
  const minutes=i.instant?Math.ceil((Date.parse(i.instant)-now)/60000):null
  const state=d.status==='cancelled'?'cancelled':days===null?'unannounced':
    days<0||(minutes!==null&&minutes<=0)?'closed':d.opens&&today<d.opens?'upcoming':
    days<=7?'closing':d.opens?'open':'dated'
  return {state,days,minutes}
}

export function Calendar({admin=false}:{admin?:boolean}){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const labels:Record<string,string>={all:t('All rounds','সব পর্ব'),open:t('Open','চলছে'),upcoming:t('Upcoming','আসন্ন'),
    closing:t('Closing in 7 days','৭ দিনের মধ্যে শেষ'),unannounced:t('Unannounced','অঘোষিত'),tracked:t('Tracked','অনুসৃত'),
    closed:t('Closed','শেষ'),cancelled:t('Cancelled','বাতিল'),estimated:t('Estimated','আনুমানিক'),
    confirmed:t('Confirmed','নিশ্চিত'),dated:t('Opening unknown','শুরু অজানা')}
  const [list,set]=useState<components['schemas']['CalendarList']>()
  const [status,report]=useState(0)
  const [refresh,reload]=useState(0)
  const [now,tick]=useState(0)
  const [query,filter]=useState({tab:'all',country:'',month:'',q:''})
  const [page,go]=useState(0)
  const [edit,select]=useState<Item>()
  const [link,show]=useState('')
  const [notice,say]=useState('')
  const [busy,lock]=useState(false)
  useEffect(()=>{
    function restore(){
      const p=new URLSearchParams(location.search)
      filter({tab:p.get('tab')||'all',month:p.get('month')||'',country:p.get('country')||'',q:p.get('q')||''})
      go(0)
    }
    restore()
    window.addEventListener('popstate',restore)
    const timer=setInterval(()=>tick(Date.now()),60000)
    return ()=>{clearInterval(timer);window.removeEventListener('popstate',restore)}
  },[])
  useEffect(()=>{
    let active=true
    async function load(){
      if(admin&&!(await api.GET('/v1/admissions/admin/access')).data?.publish){if(active)report(403);return}
      const {data,response}=await api.GET(route)
      if(active){tick(Date.now());set(data);report(response.status)}
    }
    load().catch(()=>{if(active)report(503)})
    return ()=>{active=false}
  },[refresh,admin])
  function change(values:Partial<typeof query>){
    const next={...query,...values}
    history.pushState(null,'','?'+new URLSearchParams(next))
    filter(next);go(0)
  }
  async function update(item?:Item,remove=false){
    lock(true)
    try{
      const headers=await eligibilityHeaders()
      if(item){
        const res=await api.POST('/v1/admissions/deadlines/{id}/track',{headers,params:{
          path:{id:item.id},query:{sequence:remove?0:Number(item.sequence)}}})
        if(!res.response.ok)throw Error()
      }else{
        const res=await api.POST('/v1/admissions/deadlines/subscription',{headers,params:{query:{revoke:remove}}})
        if(!res.response.ok)throw Error()
        show(res.data?.token?location.origin+'/api'+route+'/private.ics?token='+res.data.token:'')
      }
      say(t('Saved','সংরক্ষিত'));reload(n=>n+1)
    }catch{say(t('Update failed. Refresh and retry.','ব্যর্থ। আবার লোড করে চেষ্টা করুন।'))}finally{lock(false)}
  }
  const {tab,month,country,q}=query
  const items=list?.items??[]
  const results=items.filter(i=>{
    const d=i.details
    return (!country||country===d.country)&&(!month||d.closes?.startsWith(month))&&
      (tab==='all'||(tab==='tracked'?i.tracked:timing(i,now).state===tab))&&
      (d.title+' '+d.round).toLowerCase().includes(q.toLowerCase())
  })
  const rows=admin?results.slice(page*20,page*20+20):results
  const dates=[...new Set(rows.map(i=>i.details.closes?.slice(0,7)??''))]
  const start=Date.parse(month+'-01')
  const validMonth=Number.isFinite(start)&&/^\d{4}-\d{2}$/.test(month)
  const days=validMonth?new Date(Date.UTC(new Date(start).getUTCFullYear(),new Date(start).getUTCMonth()+1,0)).getUTCDate():0
  return <section className="wrap catalogue calendar">
    {admin&&<nav className="cat-nav"><Brand/><a href="/admin/admissions/programmes">{t('Programmes','প্রোগ্রাম')}</a></nav>}
    <h1>{admin?t('Calendar editor','ক্যালেন্ডার সম্পাদনা'):t('Application deadlines','আবেদনের সময়সীমা')}</h1>
    {!status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:status===403?<p role="alert">{t('Publisher access required','প্রকাশের অনুমতি প্রয়োজন')}</p>:
    !list?<button onClick={()=>reload(n=>n+1)}>{t('Calendar unavailable. Retry','ক্যালেন্ডার পাওয়া যায়নি। আবার চেষ্টা করুন')}</button>:<>
      <p role="status">{notice}</p>
      {admin&&<><button onClick={()=>select(undefined)}>{t('New round','নতুন পর্ব')}</button>
        <div id="editor"><Editor key={(edit?.id??'new')+refresh} item={edit} t={t} done={()=>{
          say(t('Published','প্রকাশিত'));select(undefined);reload(n=>n+1)
        }}/></div></>}
      <div className="controls">
        <div className="cat-buttons">{['all','open','upcoming','closing','unannounced','tracked'].map(key=>
          (key!=='tracked'||list.signedIn)&&<button key={key} aria-pressed={key===tab} onClick={()=>change({tab:key})}>{labels[key]}</button>)}</div>
        <form className="cat-search" key={q} onSubmit={e=>{e.preventDefault();change({q:String(new FormData(e.currentTarget).get('q'))})}}>
          <label>{t('Find a round','পর্ব খুঁজুন')}<input name="q" defaultValue={q}/></label><button>{t('Search','খুঁজুন')}</button>
          <label>{t('Country','দেশ')}<select value={country} onChange={e=>change({country:e.target.value})}>
            <option value="">{t('All countries','সব দেশ')}</option>
            {[...new Set(items.map(i=>i.details.country))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
          <label>{t('Month','মাস')}<input type="month" value={month} onChange={e=>change({month:e.target.value})}/></label>
          <button type="button" onClick={()=>change({month:''})}>{t('Agenda','সূচি')}</button>
        </form>
        {!admin&&<>
          <div className="cat-buttons">
            {country&&items.some(i=>i.details.country===country&&i.details.closes)&&<a href={download+'country='+country}>{t('Country calendar','দেশের ক্যালেন্ডার')} · {country} ICS</a>}
            {!!rows.length&&<button onClick={()=>window.print()}>{t('Print / Save PDF','প্রিন্ট / PDF সংরক্ষণ')}</button>}
          </div>
          <p>{t('Calendar reminders are set for 7 days and 1 day before each deadline. Check estimated dates with the official source.',
            'ক্যালেন্ডারে ৭ দিন ও ১ দিন আগে অনুস্মারক আছে। আনুমানিক তারিখ উৎসে যাচাই করুন।')}</p>
          {list.signedIn?<details><summary>{t('Private calendar for tracked rounds','অনুসৃত পর্বের ব্যক্তিগত ক্যালেন্ডার')}</summary>
            <p>{t('Anyone with this link can read tracked dates. Copy it now and subscribe in your calendar. Replacing it disables the old link.',
              'লিংকধারী অনুসৃত তারিখ দেখতে পারবেন। এখনই কপি করে ক্যালেন্ডারে যোগ করুন। নতুন লিংক পুরোনোটি বাতিল করে।')}</p>
            <button disabled={busy} onClick={()=>{if(!list.subscribed||confirm(t('Replace link?','লিংক বদলাবেন?')))update()}}>
              {list.subscribed?t('Replace link','লিংক বদলান'):t('Create link','লিংক তৈরি')}</button>
            {list.subscribed&&<button disabled={busy} onClick={()=>update(undefined,true)}>{t('Revoke','বাতিল করুন')}</button>}
            {link&&<label>{t('Private URL','ব্যক্তিগত লিংক')}<input readOnly value={link} onFocus={e=>e.target.select()}/></label>}
          </details>:<p>{t('Sign in to track rounds and receive correction alerts here.','পর্ব অনুসরণ ও সংশোধনী দেখতে সাইন ইন করুন।')}</p>}
        </>}
      </div>
      {items.some(i=>i.changed)&&<p role="alert">{t('Tracked dates changed. Review your tracked rounds.','অনুসৃত তারিখ বদলেছে। অনুসৃত পর্ব যাচাই করুন।')}</p>}
      {validMonth&&<div className="month-grid">
        {[1,2,3,4,5,6,7].map(n=><strong key={'weekday'+n}>{new Date(Date.UTC(2024,0,n)).toLocaleDateString(bn?'bn':'en',{weekday:'short',timeZone:'UTC'})}</strong>)}
        {Array.from({length:days},(_,n)=>{
        const date=month+'-'+String(n+1).padStart(2,'0')
        const matches=rows.filter(i=>i.details.closes===date)
        return <div key={date} style={n===0?{gridColumnStart:(new Date(start).getUTCDay()+6)%7+1}:undefined}>
          {matches.length?<a href={'#r'+matches[0].id}>{n+1}<small> ×{matches.length}</small></a>:n+1}</div>
      })}</div>}
      {!rows.length&&<p>{items.length?t('No matching rounds','মিল নেই'):t('No rounds published','কোনো পর্ব প্রকাশিত হয়নি')}</p>}
      {dates.map(date=><section key={date}><h2>{date?new Date(date+'-01').toLocaleDateString(bn?'bn':'en',{year:'numeric',month:'long',timeZone:'UTC'}):labels.unannounced}</h2>
        {rows.filter(i=>(i.details.closes?.slice(0,7)??'')===date).map(i=>{
          const d=i.details
          const {state,days,minutes}=timing(i,now)
          return <article key={i.id} id={'r'+i.id}>
            <div><strong>{d.closes??labels.unannounced}</strong><br/>{d.closes&&(d.hour?.slice(0,5)??t('Hour unknown','সময় অজানা'))} {d.zone}
              {d.offsetMinutes!=null&&<p>UTC {d.offsetMinutes} {t('minutes','মিনিট')}</p>}
              <p>{labels[d.status]} · {labels[state]}</p>
              {days!==null&&days>=0&&state!=='cancelled'&&state!=='closed'&&<strong>{minutes!==null&&minutes<1440?
                minutes+t(' minutes left',' মিনিট বাকি'):days===0?t('Today','আজ'):days+t(' days left',' দিন বাকি')}</strong>}
            </div>
            <div><h3>{d.title}</h3><p>{d.country} · {d.cycle} · {d.round}</p>
              {d.opens&&<p>{t('Opens','শুরু')} {d.opens}</p>}
              <p>{d.wording}</p>
              {d.status!=='cancelled'&&state!=='closed'&&<p><strong>{t('Action','কাজ')}</strong> · {d.action}</p>}
              {d.excerpt&&<blockquote>{d.excerpt} — {d.licence}</blockquote>}
              <a href={d.source} rel="noreferrer">{t('Official source','সরকারি উৎস')}</a> · {t('Checked','যাচাইকৃত')} {d.checkedOn}
              <div className="cat-buttons">
                {admin?<a href="#editor" onClick={()=>select(i)}>{t('Edit revision','সংস্করণ সম্পাদনা')} {i.sequence}</a>:<>
                  {d.closes&&<a href={download+'id='+i.id}>{t('Add to calendar','ক্যালেন্ডারে যোগ করুন')} · ICS</a>}
                  {list.signedIn&&<button disabled={busy} onClick={()=>update(i,i.tracked)}>{i.tracked?t('Untrack','অনুসরণ বন্ধ'):t('Track','অনুসরণ')}</button>}
                  {i.changed&&<button disabled={busy} onClick={()=>update(i)}>{t('Mark correction reviewed','সংশোধন দেখেছি')}</button>}
                </>}
              </div>
            </div>
          </article>
        })}
      </section>)}
      {admin&&<div className="cat-buttons">{page>0&&<button onClick={()=>go(page-1)}>{t('Previous','আগে')}</button>}
        {(page+1)*20<results.length&&<button onClick={()=>go(page+1)}>{t('Next','পরে')}</button>}</div>}
    </>}
  </section>
}
