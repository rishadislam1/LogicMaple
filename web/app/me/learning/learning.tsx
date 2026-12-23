'use client'
import {Discussion} from '../../community/thread'
import {useEffect,useRef,useState} from 'react'
import type {Schema} from '../../articles/model'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {useSettings} from '../../store'
import {OwnedPlayer} from '../../media/player/player'
import {download,ticket} from '../../media/access'
import {onForget} from '../reading/session'
import '../../courses/academy.css'
import './learning.css'
import {Exam} from '../../assessments/exam'
import {Award} from '../../assessments/award'

const base='/me/learning'
const endpoint='/v1/courses/learning/{id}'
type View=Schema['StudyView']
type Card=Schema['StudyCard']

export function Learning({id,lesson}:{id?:string;lesson?:string}){
  const bn=useSettings().language==='bn'
  const t=(en:string,b:string)=>bn?b:en
  const [cards,list]=useState<Card[]>()
  const [view,set]=useState<View>()
  const [status,code]=useState(0)
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const session=useRef<AbortSignal|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();list(undefined);set(undefined);code(401)})
    async function load(){
      const options={signal,cache:'no-store' as const}
      if(!id){
        const r=await api.GET('/v1/courses/learning',options)
        if(!signal.aborted){list(r.data);code(r.response.status)}
        return
      }
      const r=await api.GET(endpoint,{...options,params:{path:{id},query:{lesson}}})
      if(signal.aborted)return
      const data=r.data
      if(data&&lesson&&(data.card.resume!==lesson||!Number(data.card.revision))){
        const {revision,edition}=data.card
        const result=await api.POST(endpoint,{signal,params:{path:{id}},headers:await eligibilityHeaders(),
          body:{revision,edition,action:'open',lesson,note:null,due:null,zone:null}})
        if(!signal.aborted){set(result.data);code(result.response.status)}
      }else{set(data);code(r.response.status)}
    }
    load().catch(()=>{if(!signal.aborted)code(503)})
    return ()=>{controller.abort();clear()}
  },[id,lesson])
  const title=t('My courses','আমার কোর্স')
  const browse=<a href="/courses">{t('Browse courses','কোর্স দেখুন')}</a>
  const retry=<button onClick={()=>location.reload()}>{t('Reload','আবার লোড করুন')}</button>
  const stale=t('Progress changed on another device. Reload before saving.','অন্য ডিভাইসে পরিবর্তন হয়েছে। আবার লোড করুন।')
  if(!view&&!cards)return <section className="academy"><h1>{title}</h1>
    <p role="status">{!status?t('Loading…','লোড হচ্ছে…'):status===409?stale:[401,403,404].includes(status)?
      t('Sign in with course access and finish earlier lessons first.','প্রবেশাধিকার ও আগের পাঠ যাচাই করুন।'):t('Unable to load.','লোড করা যায়নি।')}</p>
    {status!==0&&<nav><a href={base}>{title}</a><a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a>{retry}</nav>}</section>
  function progress(c:Card){
    return <div className="study-count"><progress aria-label={t('Lessons completed','সম্পন্ন পাঠ')} max={Number(c.total)} value={Number(c.completed)}/>
      {c.completed} / {c.total} · {Number(c.completed)===Number(c.total)?t('Complete','সম্পন্ন'):t('Lessons complete','পাঠ সম্পন্ন')}</div>
  }
  function resume(c:Card){
    return <a href={base+'/'+c.id+'/'+c.resume}>{Number(c.completed)===Number(c.total)?t('Review','আবার পড়ুন'):t('Continue learning','পড়া চালিয়ে যান')} →</a>
  }
  if(!view)return <section className="academy enrolled-study"><header className="academy-hero"><strong>LogicMaple Academy</strong><h1>{title}</h1></header>
    {!cards?.length&&<p>{t('No active courses yet.','এখনও কোনো সক্রিয় কোর্স নেই।')}</p>}
    {cards?.map(c=><article key={c.id}><h2><a href={base+'/'+c.id}>{c.title}</a></h2>{progress(c)}{resume(c)}</article>)}{browse}</section>
  const {course,card,finished,notes}=view
  const all=course.sections.flatMap(s=>s.lessons)
  const next=all.find(l=>!finished.includes(l.id))
  const active=all.find(l=>l.id===lesson)
  const home=base+'/'+card.id
  async function save(action:string,note:string|null=null,due:string|null=null){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    lock(true);say('')
    try{
      const r=await api.POST(endpoint,{signal,params:{path:{id:card.id}},headers:await eligibilityHeaders(),
        body:{action,revision:card.revision,edition:card.edition,lesson:lesson??null,note,due,zone:Intl.DateTimeFormat().resolvedOptions().timeZone}})
      if(signal.aborted)return
      if(!r.data){
        if([401,403,404].includes(r.response.status)){set(undefined);code(r.response.status)}
        else say(r.response.status===400&&action==='complete'?t('Pass the assessment first.','আগে মূল্যায়নে পাস করুন।'):r.response.status===409?stale:t('Check your entry and retry.','তথ্য যাচাই করুন।'))
        return
      }
      set(r.data);say(t('Saved','সংরক্ষিত'))
    }catch{if(!signal.aborted)say(t('Offline. Try again.','আবার চেষ্টা করুন।'))}
    finally{lock(false)}
  }
  return <section className="academy enrolled-study">
    <nav><a href={base}>← {title}</a><a href={home}>{t('Overview','পরিচিতি')}</a></nav>
    <header><small>{t('Edition','সংস্করণ')} {card.edition}</small><h1>{course.title}</h1>{progress(card)}</header>
    <p role="status">{message} {message===stale&&retry}</p>
    <div className="study-layout">
      <aside><details open={!lesson}><summary>{t('Curriculum','পাঠক্রম')}</summary>
        {course.sections.map((s,i)=><div key={i}><h2>{s.title}</h2><ol>{s.lessons.map(l=><li key={l.id}>
          {finished.includes(l.id)||next===l?<a aria-current={lesson===l.id?'page':undefined} href={home+'/'+l.id}>{finished.includes(l.id)?'✓ ':''}{l.title}</a>:
            <span>{l.title} · {t('Locked','বন্ধ')}</span>}</li>)}</ol></div>)}</details></aside>
      {active?<article><h2>{active.title}</h2><small>{active.minutes} {t('minutes','মিনিট')}</small>
        {active.video&&<OwnedPlayer key={active.video} id={active.video}/>}
        <p className="study-text">{active.body}</p>
        {active.book&&<p><a href={'/tutorials/'+active.book}>{t('Read book','বই পড়ুন')} →</a></p>}
        {active.resources.map((asset,i)=><button key={asset} onClick={()=>ticket(asset,'original').then(download).catch(()=>say(t('Resource unavailable','উপকরণ নেই')))}>{t('Resource','উপকরণ')} {i+1} ↓</button>)}
        <form onSubmit={e=>{e.preventDefault();void save('note',String(new FormData(e.currentTarget).get('note')))}}><label>{t('Private notes','ব্যক্তিগত নোট')}
          <textarea name="note" rows={5} maxLength={4000} defaultValue={notes[active.id]??''}/></label>
          <button disabled={busy}>{t('Save notes','নোট সংরক্ষণ')}</button></form>
        <Exam key={active.id+':'+card.edition} product={card.id} edition={card.edition} lesson={active.id}/>
        {!finished.includes(active.id)?<button className="primary" disabled={busy} onClick={()=>save('complete')}>{t('Mark complete','সম্পন্ন করুন')}</button>:
          next?<a href={home+'/'+next.id}>{t('Next lesson','পরবর্তী পাঠ')} →</a>:<a href={base}>{title}</a>}
      </article>:<article><h2>{t('Course overview','কোর্স পরিচিতি')}</h2><p>{course.summary}</p>
        {!!course.prerequisites.length&&<><h3>{t('Prerequisites','পূর্বশর্ত')}</h3><ul>{course.prerequisites.map((p,i)=><li key={i}>{p}</li>)}</ul></>}
        <p>{t('Complete every lesson in order to finish this edition.','এই সংস্করণের সব পাঠ ক্রমানুসারে শেষ করুন।')}</p>
        {resume(card)}
        {!next&&<Award key={card.edition} product={card.id} edition={card.edition}/>}
        {Number(card.latest)>Number(card.edition)&&<p><button disabled={busy} onClick={()=>{if(confirm(t('Reset progress and keep notes for matching lessons?','অগ্রগতি পুনরায় শুরু করবেন?')))void save('upgrade')}}>{t('Upgrade to edition','নতুন সংস্করণ')} {card.latest}</button></p>}
        {next&&<><h3>{t('Study schedule','পড়ার সময়সূচি')}</h3>
          {card.due&&<p>{new Date(card.due).toLocaleString(bn?'bn':'en',{timeZone:card.zone})} · {card.zone} <button disabled={busy} onClick={()=>save('schedule')}>{t('Cancel reminder','বাতিল')}</button></p>}
          <form onSubmit={e=>{e.preventDefault();void save('schedule',null,new Date(String(new FormData(e.currentTarget).get('date'))).toISOString())}}>
            <label>{t('Next session · local time','পরবর্তী পাঠ · স্থানীয় সময়')}<input name="date" type="datetime-local" required/></label>
            <button disabled={busy}>{t('Set inbox reminder','রিমাইন্ডার দিন')}</button></form></>}
      </article>}
    </div><Discussion kind="qa" topic={card.id}/></section>
}
