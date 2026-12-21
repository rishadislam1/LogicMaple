'use client'

import {useEffect,useState} from 'react'
import {useSettings} from '../../store'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {Target} from './target'
import {statuses,kinds,reminders,path,templates,type Plan,type Schema,type Step,type T} from './model'
import '../../catalogue/catalogue.css'
import './planner.css'

type View=Schema['PlanView']
export function Planner(){
  const bn=useSettings().language==='bn'
  const t:T=(en,local)=>bn?local:en
  const [plans,list]=useState<View[]>([])
  const [vault,files]=useState<Schema['VaultFile'][]>([])
  const [status,set]=useState(0)
  const [refresh,reload]=useState(0)
  const [board,layout]=useState(true)
  const [today,date]=useState('')
  const [item,select]=useState<View>()
  const [draft,edit]=useState<Plan>()
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  useEffect(()=>{
    let active=true
    async function load(){
      const result=await api.GET(path)
      if(!active)return
      if(!result.data){set(result.response.status);return}
      const docs=await api.GET('/v1/admissions/applications/vault')
      if(!active)return
      if(!docs.data){set(docs.response.status);return}
      list(result.data);files(docs.data);set(200)
    }
    function clock(){date(new Intl.DateTimeFormat('sv-SE').format(new Date()))}
    clock()
    const timer=setInterval(clock,60000)
    load().catch(()=>{if(active)set(503)})
    return ()=>{active=false;clearInterval(timer)}
  },[refresh])
  function start(p?:Plan,v?:View){
    edit(p);select(v);say('')
    window.scrollTo(0,0)
  }
  async function write(remove=false){
    if(!draft||busy)return
    if(remove&&!confirm(t('Delete this plan, history and notes? Vault files stay private in My files.','পরিকল্পনা, ইতিহাস ও নোট মুছবেন? ফাইল ভল্টে থাকবে।')))return
    lock(true)
    try{
      const headers=await eligibilityHeaders()
      const result=remove&&item?await api.DELETE('/v1/admissions/applications/{id}',{headers,params:{path:{id:item.id},query:{version:Number(item.version)}}}):
        await api.POST(path,{headers,body:{id:item?.id??null,version:item?.version??0,details:draft}})
      if(result.response.status===409||result.response.status===404){say(t('Plan changed or removed. Return to the board and refresh.','পরিকল্পনা বদলেছে। বোর্ডে ফিরে রিফ্রেশ করুন।'));return}
      if(!result.response.ok)throw Error()
      start();set(0);reload(n=>n+1);say(remove?t('Plan deleted','পরিকল্পনা মুছেছে'):t('Plan saved','পরিকল্পনা সংরক্ষিত'))
    }catch{say(t('Check your dates, HTTPS link and vault access. Unlink missing files and retry.','তারিখ, HTTPS লিংক ও ফাইলের অনুমতি যাচাই করুন। অনুপস্থিত ফাইল সরান।'))}finally{lock(false)}
  }
  function card(v:View){
    const p=v.plan.details
    return <article key={v.id}><h3>{p.target}</h3><p>{p.intake}</p>
      <p>{t(...statuses[p.status])} · {p.deadline??t('No date','তারিখ নেই')}</p>
      {reminders(p,today,t).map((r,i)=><p className="due" key={i}>{r}</p>)}
      {!!v.unavailable.length&&<p className="due">{t('Document unavailable','নথি পাওয়া যায়নি')}</p>}
      <button onClick={()=>start(p,v)}>{t('Open plan','পরিকল্পনা খুলুন')}</button>
    </article>
  }
  function step(index:number,patch:Partial<Step>){
    if(draft)edit({...draft,steps:draft.steps.map((s,i)=>i===index?{...s,...patch}:s)})
  }
  function absent(s:Step){return s.document&&!vault.some(f=>f.id===s.document)}
  const timeline=draft?[
    ...draft.steps.map(s=>({day:s.due,text:t(...kinds[s.kind])+' · '+s.title+(absent(s)?t(' · File unavailable',' · ফাইল নেই'):s.done?' ✓':''),
      reminder:s.done?null:s.remind})),
    ...(draft.deadline?[{day:draft.deadline,text:t('Application deadline','আবেদনের সময়সীমা'),reminder:null}]:[]),
    ...(draft.respondBy?[{day:draft.respondBy,text:t('Respond to offer','অফারের উত্তর দিন'),reminder:null}]:[])
  ].sort((a,b)=>(a.day??'z').localeCompare(b.day??'z')):[]
  return <section className="wrap catalogue planner">
    <h1>{t('Application planner','আবেদন পরিকল্পনা')}</h1>
    <p className="screen">{t('Your private workspace. Apply directly through the official portal. Reminders appear here on your device’s local date.',
      'আপনার ব্যক্তিগত পরিকল্পনা। সরাসরি সরকারি পোর্টালে আবেদন করুন। স্থানীয় তারিখ অনুযায়ী এখানে অনুস্মারক দেখাবে।')}</p>
    <p role="status" className="screen">{message}</p>
    {!status?<p>{t('Loading…','লোড হচ্ছে…')}</p>:status===401||status===403?<a href="/auth/sign-in">{t('Sign in with a student account','শিক্ষার্থী অ্যাকাউন্ট দিয়ে সাইন ইন করুন')}</a>:
    status!==200?<button onClick={()=>reload(n=>n+1)}>{t('Planner unavailable. Retry','আবার চেষ্টা করুন')}</button>:!draft?<div className="screen">
      <Target t={t} choose={p=>start(p)}/>
      <div className="cat-buttons">
        <button aria-pressed={board} onClick={()=>layout(true)}>{t('Board','বোর্ড')}</button>
        <button aria-pressed={!board} onClick={()=>layout(false)}>{t('List','তালিকা')}</button>
        <button onClick={()=>{set(0);reload(n=>n+1)}}>{t('Refresh','রিফ্রেশ')}</button>
        <a href="/me/files">{t('Private vault','ব্যক্তিগত ভল্ট')}</a>
      </div>
      {!plans.length?<p>{t('Add your first intake to start planning.','শুরু করতে প্রথম পর্ব যোগ করুন।')}</p>:
        board?<div className="lanes">{Object.entries(statuses).map(([key,label])=>{
          const items=plans.filter(p=>p.plan.details.status===key)
          return <section key={key}><h2>{t(...label)} · {items.length}</h2>{items.map(card)}</section>
        })}</div>:<section><h2>{t('All intakes','সব পর্ব')}</h2>{plans.map(card)}</section>}
    </div>:<>
      <form className="screen" onSubmit={e=>{e.preventDefault();write()}}>
        <fieldset disabled={busy}><legend>{t('Intake details','পর্বের তথ্য')}</legend>
          <div className="plan-fields">
            <label>{t('Target','লক্ষ্য')}<input required readOnly={!!draft.programme} maxLength={300} value={draft.target} onChange={e=>edit({...draft,target:e.target.value})}/></label>
            <label>{t('Intake','পর্ব')}<input required readOnly={!!draft.programme} maxLength={300} value={draft.intake} onChange={e=>edit({...draft,intake:e.target.value})}/></label>
            <label>{t('Official HTTPS portal','সরকারি HTTPS পোর্টাল')}<input required readOnly={!!draft.programme} type="url" pattern="https://.+" value={draft.apply} onChange={e=>edit({...draft,apply:e.target.value})}/></label>
            <label>{t('Status','অবস্থা')}<select value={draft.status} onChange={e=>edit({...draft,status:e.target.value})}>
              {Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}</select></label>
            <label>{t('Personal deadline','নিজের সময়সীমা')}<input type="date" value={draft.deadline??''} onChange={e=>edit({...draft,deadline:e.target.value||null})}/></label>
            <label>{t('Offer response by','অফারের উত্তরের সময়')}<input type="date" value={draft.respondBy??''} onChange={e=>edit({...draft,respondBy:e.target.value||null})}/></label>
          </div>
          <label>{t('Offer and conditions','অফার ও শর্ত')}<textarea maxLength={2000} value={draft.offer} onChange={e=>edit({...draft,offer:e.target.value})}/></label>
          <label>{t('Self-reported outcome','নিজের ফলাফল')}<input maxLength={1000} value={draft.outcome} onChange={e=>edit({...draft,outcome:e.target.value})}/></label>
          <label>{t('Private notes · excluded from print','ব্যক্তিগত নোট · প্রিন্ট হবে না')}<textarea maxLength={5000} value={draft.notes} onChange={e=>edit({...draft,notes:e.target.value})}/></label>
          <h2>{t('Checklists','করণীয় তালিকা')}</h2>
          <a href="/me/files" target="_blank" rel="noreferrer">{t('Manage private vault','ব্যক্তিগত ভল্ট পরিচালনা')}</a>
          {draft.steps.map((s,i)=><fieldset key={i}><legend>{t(...kinds[s.kind])} {i+1}</legend>
            <div className="plan-fields">
              <label>{t('Item','বিষয়')}<input required maxLength={300} value={s.title} onChange={e=>step(i,{title:e.target.value})}/></label>
              <label>{t('Due','শেষ তারিখ')}<input type="date" value={s.due??''} onChange={e=>step(i,{due:e.target.value||null})}/></label>
              <label>{t('Remind me','অনুস্মারক')}<input type="date" max={s.due??undefined} value={s.remind??''} onChange={e=>step(i,{remind:e.target.value||null})}/></label>
              {s.kind==='document'&&<label>{t('Vault file','ভল্ট ফাইল')}<select value={s.document??''} onChange={e=>step(i,{document:e.target.value||null,done:false})}>
                <option value="">{t('No file','ফাইল নেই')}</option>
                {absent(s)&&<option disabled value={s.document!}>{t('Unavailable · unlink','পাওয়া যায়নি · সরান')}</option>}
                {vault.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
              </select></label>}
              <label className="cat-checkbox"><input type="checkbox" disabled={!!absent(s)} checked={!absent(s)&&s.done} onChange={e=>step(i,{done:e.target.checked})}/>{t('Complete','সম্পন্ন')}</label>
              <button type="button" onClick={()=>edit({...draft,steps:draft.steps.filter((_,n)=>n!==i)})}>{t('Remove','সরান')}</button>
            </div>
          </fieldset>)}
          <div className="cat-buttons">{Object.entries(kinds).map(([kind,label])=><button type="button" key={kind} disabled={draft.steps.length>=100}
            onClick={()=>edit({...draft,steps:[...draft.steps,{kind,title:'',due:null,remind:null,done:false,document:null}]})}>+ {t(...label)}</button>)}</div>
          <div className="cat-buttons"><button>{t('Save plan','সংরক্ষণ')}</button>
            <button type="button" onClick={()=>start()}>{t('Cancel','বাতিল')}</button>
            {item&&<button type="button" onClick={()=>write(true)}>{t('Delete plan','পরিকল্পনা মুছুন')}</button>}
          </div>
        </fieldset>
      </form>
      <section className="roadmap"><h2>{t('Roadmap','রোডম্যাপ')} · {draft.target}</h2><p>{draft.intake} · {t(...statuses[draft.status])}</p>
        {item&&<a href={item.plan.details.apply} rel="noreferrer" target="_blank">{t('Official application portal','সরকারি আবেদন পোর্টাল')}</a>}
        {draft.programme&&<p><a href={'/programmes/'+draft.programme}>{t('Verify current round and cutoff','বর্তমান পর্ব ও সময় যাচাই করুন')}</a></p>}
        <ol>{timeline.map((x,i)=><li key={i}>{x.day??'—'} · {x.text} {x.reminder&&<small>{t('Reminder','অনুস্মারক')} {x.reminder}</small>}</li>)}</ol>
        <button className="screen" onClick={()=>window.print()}>{t('Print roadmap','রোডম্যাপ প্রিন্ট')}</button>
      </section>
      {item&&<section className="screen"><h2>{t('Status and deadline history','অবস্থা ও সময়সীমার ইতিহাস')}</h2>
        {item.plan.history.map((x,i)=><p key={i}>{new Date(x.at).toLocaleString()} · {t(...statuses[x.status])} · {x.deadline??'—'}</p>)}</section>}
    </>}
    <section className="screen"><h2>{t('Free English templates','বিনামূল্যে ইংরেজি নমুনা')}</h2>
      {templates.map(([en,local,text])=><details key={en}><summary>{t(en,local)}</summary>
        <p lang="en">{text}</p><a download={en+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(text)}>{t('Download text','ডাউনলোড')}</a>
      </details>)}
    </section>
  </section>
}
