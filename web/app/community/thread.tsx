'use client'
import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {useCopy} from '../assessments/copy'
import {onForget} from '../me/reading/session'
import './community.css'

const path='/v1/community/{kind}/{topic}'
const zero='00000000-0000-0000-0000-000000000000'
type Entry=Schema['ThreadEntry']
export function Discussion({kind,topic=zero}:{kind:string;topic?:string}){
  return <Thread key={kind+topic} kind={kind} topic={topic}/>
}
function Thread({kind,topic}:{kind:string;topic:string}){
  const t=useCopy()
  const [data,set]=useState<Schema['ThreadPage']>()
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const [status,code]=useState(0)
  const [reload,refresh]=useState(0)
  const session=useRef<AbortSignal|null>(null)
  const story=kind==='experience',privateRequest=kind==='correction',review=kind==='review'
  const categories:Record<string,string>={planning:t('Planning','পরিকল্পনা'),language:t('Language preparation','ভাষার প্রস্তুতি'),
    funding:t('Funding research','অর্থায়ন'),coursework:t('Coursework','পাঠ্যক্রম'),adjustment:t('Settling in','মানিয়ে নেওয়া')}
  const title=kind==='story'?t('Original student stories','শিক্ষার্থীদের নিজস্ব গল্প'):story?t('Student experiences','শিক্ষার্থীর অভিজ্ঞতা'):privateRequest?t('Request a correction','সংশোধনের অনুরোধ'):
    review?t('Verified course reviews','যাচাইকৃত পর্যালোচনা'):kind==='qa'?t('Course Q&A','কোর্স প্রশ্নোত্তর'):t('Discussion','আলোচনা')
  useEffect(()=>{
    const controller=new AbortController()
    const signal=controller.signal
    session.current=signal
    const clear=onForget(()=>{controller.abort();set(undefined);code(401);say('')})
    api.GET(path,{params:{path:{kind,topic}},signal,cache:'no-store'}).then(r=>{
      if(!signal.aborted){set(r.data);code(r.response.status)}
    }).catch(()=>{if(!signal.aborted){set(undefined);code(503)}})
    return ()=>{clear();controller.abort()}
  },[kind,topic,reload])
  async function act(action:string,row?:Entry,form?:HTMLFormElement){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    if(action==='withdraw'&&!confirm(t('Withdraw this entry?','প্রত্যাহার করবেন?')))return
    const fields=form?new FormData(form):null
    lock(true);say('')
    try{
      const r=await api.POST(path,{signal,headers:await eligibilityHeaders(),params:{path:{kind,topic}},body:{
        action,post:row?.id??null,revision:row?.revision??0,text:String(fields?.get('text')??''),
        rating:Number(fields?.get('rating')??0),consent:fields?.has('consent')??false}})
      if(signal.aborted)return
      if(!r.response.ok){
        if([401,403].includes(r.response.status)){set(undefined);code(r.response.status)}
        say(r.response.status===409?t('Duplicate or changed entry. Refresh and check.','হালনাগাদ করে দেখুন।'):t('Check access, duplicates and community rules.','প্রবেশাধিকার ও নিয়ম দেখুন।'))
        return
      }
      form?.reset()
      say(action==='post'||action==='edit'?t('Submitted for moderation.','পর্যালোচনায় পাঠানো হয়েছে।'):t('Updated','হালনাগাদ হয়েছে'))
      refresh(n=>n+1)
    }catch{if(!signal.aborted)say(t('Offline. Retry.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function compose(label:string,action='post',row?:Entry){
    const category=story&&action==='post'
    return <form onSubmit={e=>{e.preventDefault();void act(action,row,e.currentTarget)}}>
      {review&&!row&&<label>{t('Rating out of five','পাঁচের মধ্যে')}<select name="rating" required defaultValue=""><option value="">—</option>
        {[5,4,3,2,1].map(n=><option key={n}>{n}</option>)}</select></label>}
      {category?<><label>{t('What did you work on?','কোন বিষয়ে কাজ করেছেন?')}<select name="text">{Object.entries(categories).map(([v,k])=><option value={v} key={v}>{k}</option>)}</select></label>
        <label><input type="checkbox" name="consent" required/> {t('Include my experience in anonymous counts until I withdraw.','প্রত্যাহার করা পর্যন্ত বেনামে গণনায় সম্মতি দিচ্ছি।')}</label></>:
        <label>{label}<textarea required minLength={2} maxLength={1000} name="text" rows={3} defaultValue={action==='edit'?row?.text:''}/></label>}
      {kind==='story'&&action==='post'&&<label><input type="checkbox" name="consent" required/> {t('I wrote this story and consent to public display after review until I withdraw it. Leave out personal details.','এই গল্প আমার লেখা। প্রত্যাহার করা পর্যন্ত পর্যালোচনার পর প্রকাশে সম্মত। ব্যক্তিগত তথ্য বাদ দিন।')}</label>}
      <button disabled={busy}>{t('Submit','জমা দিন')}</button>
    </form>
  }
  const rows=data?.entries??[]
  function entry(row:Entry,depth=0):ReactNode{
    const visible=row.state==='approved'&&!privateRequest&&!story
    const interact=data?.signedIn&&!data.blocked&&visible
    return <li key={row.id+':'+row.revision}>
      <small>{row.mine?t('You','আপনি'):row.instructor?t('Instructor','প্রশিক্ষক'):review?t('Verified buyer','যাচাইকৃত ক্রেতা'):t('Member','সদস্য')} · {new Date(row.created).toLocaleDateString()} · {row.state}</small>
      {Number(row.rating)>0&&<strong> {row.rating}/5</strong>}
      <p>{story?categories[row.text]:row.text}</p>
      {visible&&<span>{t('Likes','পছন্দ')} {row.likes}</span>}
      {interact&&!row.mine&&<>
        <button disabled={busy} aria-pressed={row.liked} onClick={()=>act('like',row)}>{row.liked?t('Unlike','সরান'):t('Like','পছন্দ')}</button>
        {!row.reported&&<details><summary>{t('Report','রিপোর্ট')}</summary>{compose(t('Reason','কারণ'),'report',row)}</details>}</>}
      {kind!=='story'&&interact&&data?.canPost&&depth<5&&<details><summary>{t('Reply','উত্তর')}</summary>{compose(t('Your reply','আপনার উত্তর'),'post',row)}</details>}
      {row.mine&&row.state!=='withdrawn'&&<>
        {kind!=='story'&&!story&&!data?.blocked&&['pending','approved'].includes(row.state)&&<details><summary>{t('Edit','সম্পাদনা')}</summary>{compose(t('Revised text','সংশোধিত লেখা'),'edit',row)}</details>}
        {row.state==='rejected'&&<details><summary>{t('Appeal','আপিল')}</summary>{compose(t('Why reconsider?','পুনর্বিবেচনার কারণ'),'appeal',row)}</details>}
        <button disabled={busy} onClick={()=>act('withdraw',row)}>{t('Withdraw','প্রত্যাহার')}</button></>}
      {rows.some(x=>x.parent===row.id)&&<ul>{rows.filter(x=>x.parent===row.id).reverse().map(x=>entry(x,depth+1))}</ul>}
    </li>
  }
  return <section className="community"><h2>{title}</h2>
    <a href="/policies/community">{t('Community guidelines','আলোচনার নিয়ম')}</a>
    <p role="status">{message||(!status?t('Loading…','লোড হচ্ছে…'):!data?t('Unavailable or restricted.','অনুপলব্ধ বা সীমাবদ্ধ।'):'')}</p>
    <button disabled={busy} onClick={()=>refresh(n=>n+1)}>{t('Refresh','হালনাগাদ')}</button>
    {data&&<>
      {story&&<><p>{t('Self-reported topics only. These counts do not measure admission outcomes.','নিজের দেওয়া তথ্য। এগুলো ভর্তির ফল নয়।')}</p>
        {data.summary.length?data.summary.map(s=><p key={s.category}>{categories[s.category]} · {s.count}</p>):<p>{t('No shared experiences yet.','এখনও কোনো অভিজ্ঞতা নেই।')}</p>}</>}
      {privateRequest&&<p>{t('Private to you and moderators. Include the page title and the proposed change.','শুধু আপনি ও পর্যালোচক দেখবেন। পৃষ্ঠার নাম ও সংশোধন লিখুন।')}</p>}
      {data.blocked?<p>{t('Posting restricted','লেখা সীমাবদ্ধ')}</p>:!data.signedIn?<a href="/auth/sign-in">{t('Sign in to participate','সাইন ইন করুন')}</a>:
        data.canPost?((!story&&!review)||!rows.some(r=>r.mine&&!r.parent&&r.state!=='withdrawn'))&&compose(title):
          <p>{t('An active purchase is required to review.','পর্যালোচনার জন্য ক্রয় প্রয়োজন।')}</p>}
      {!rows.length&&!story&&<p>{t('No entries yet.','এখনও কিছু নেই।')}</p>}
      <ul>{rows.filter(r=>!r.parent||!rows.some(x=>x.id===r.parent)).map(r=>entry(r))}</ul>
    </>}
  </section>
}
