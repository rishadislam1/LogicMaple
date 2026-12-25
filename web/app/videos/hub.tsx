'use client'
import {go} from '../go'
import {Discussion} from '../community/thread'
import Image from 'next/image'
import {useEffect,useRef,useState} from 'react'
import {useSettings} from '../store'
import {api,eligibilityHeaders} from '../eligibility/client'
import {onForget} from '../me/reading/session'
import type {Schema} from '../articles/model'
import {Source} from './source'
import {OwnedPlayer} from '../media/player/player'
import {ShareWhatsApp} from '../updates/share'
import './hub.css'

type Clip=Schema['HubVideo']
type Props={initial?:Schema['HubCatalogue'];view:string;value?:string;query?:string;playlist?:string;start?:number}
const me='/v1/videos/me'
const zero='00000000-0000-0000-0000-000000000000'
const path=(type:string,v:string)=>'/videos/'+type+'/'+encodeURIComponent(v)
const stamp=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const autoKey='lm-hub-autoplay'

export function Hub({initial,view,value='',query='',playlist='',start:offset}:Props){
  const start=offset??0
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [catalogue,show]=useState(initial)
  const [failed,fail]=useState(false)
  const [member,set]=useState<Schema['HubPersonal']>()
  const [checked,check]=useState(false)
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const [link,share]=useState('')
  const [auto,toggle]=useState(false)
  const [playNow,begin]=useState(false)
  const [tab,pick]=useState(0)
  const [limit,more]=useState(18)
  const elapsed=useRef(start)
  const recorded=useRef(false)
  const session=useRef<AbortController|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    session.current=controller
    const {signal}=controller
    const clear=onForget(()=>{controller.abort();set(undefined);check(true);toggle(false);begin(false);say('');try{sessionStorage.removeItem(autoKey)}catch{/* session disabled */}})
    if(!initial)api.GET('/v1/videos',{signal,cache:'no-store'}).then(r=>{
      if(!signal.aborted){show(r.data);fail(!r.data)}
    }).catch(()=>{if(!signal.aborted)fail(true)})
    api.GET(me,{signal,cache:'no-store'}).then(r=>{
      if(!signal.aborted){set(r.data);check(true)}
    }).catch(()=>{if(!signal.aborted)check(true)})
    queueMicrotask(()=>{if(signal.aborted)return;try{
      const target=sessionStorage.getItem(autoKey)
      if(target){toggle(true);begin(target===value);sessionStorage.setItem(autoKey,'enabled')}
    }catch{/* Autoplay defaults off. */}})
    return ()=>{controller.abort();clear()}
  },[initial,value])
  const prefs=member?.preferences
  async function act(action:string,target=zero){
    const signal=session.current?.signal
    if(!member||busy||signal?.aborted)return
    lock(true)
    try{
      const headers=await eligibilityHeaders()
      const r=await api.POST(me,{headers,signal,body:{action,target,expected:member.revision}})
      if(signal?.aborted)return
      if(r.data){set(r.data);say(action==='watch'?'':t('Saved','সংরক্ষিত'))}
      else if(r.response.status===409)say(t('Changed on another device. Reload to retry.','অন্যত্র পরিবর্তিত। আবার খুলুন।'))
      else throw Error()
    }catch{if(!signal?.aborted)say(t('Could not save. Please retry.','সংরক্ষণ হয়নি। আবার চেষ্টা করুন।'))}
    finally{lock(false)}
  }
  async function report(reason:string){
    lock(true)
    try{
      const r=await api.POST('/v1/videos/me/reports',{headers:await eligibilityHeaders(),body:{video:value,reason}})
      say(r.data?t('Report received','প্রতিবেদন পাওয়া গেছে'):r.response.status===409?t('Already reported','আগেই জানানো হয়েছে'):t('Report failed','পাঠানো যায়নি'))
    }catch{say(t('Report failed','পাঠানো যায়নি'))}finally{lock(false)}
  }
  const {channels=[],videos=[],playlists=[]}=catalogue??{}
  const byId=(id:string)=>videos.find(v=>v.id===id)
  const ordered=(ids:string[])=>ids.map(byId).filter((v):v is Clip=>!!v)
  const current=byId(value)
  const channel=channels.find(c=>c.id===(current?.channel??value))
  const list=playlists.find(p=>p.id===(view==='playlist'?value:playlist))
  const fromList=list&&list.videos.includes(value)?list:undefined
  const queue=fromList?ordered(fromList.videos.slice(fromList.videos.indexOf(value)+1)):
    videos.filter(v=>v.id!==value&&(v.topic===current?.topic||v.channel===current?.channel||v.category===current?.category))
  const watch=(v:Clip,p?:string)=>path('watch',v.id)+(p?'?list='+p:'')
  const next=queue[0]
  function autoplay(yes:boolean){
    toggle(yes)
    try{if(yes)sessionStorage.setItem(autoKey,'enabled');else sessionStorage.removeItem(autoKey)}catch{/* This page only. */}
  }
  function ended(){
    if(auto&&next){
      try{sessionStorage.setItem(autoKey,next.id)}catch{/* Continue with manual playback. */}
      go(watch(next,fromList?.id))
    }
  }
  function started(){
    if(prefs?.historyEnabled&&!recorded.current&&!busy){recorded.current=true;void act('watch',value)}
  }
  const reaction=prefs?.reactions.find(r=>r.video===value)?.value
  const login=<a href="/auth/sign-in">{t('Sign in for personal features','ব্যক্তিগত সুবিধার জন্য সাইন ইন করুন')}</a>

  const history=prefs&&<label><input type="checkbox" checked={prefs.historyEnabled} disabled={busy}
    onChange={e=>{recorded.current=false;void act(e.target.checked?'enable':'disable')}}/>{t('Keep watch history · turning off clears it','ইতিহাস রাখুন · বন্ধ করলে মুছে যাবে')}</label>
  const empty=<p role="status">{t('No videos available.','কোনো ভিডিও নেই।')}</p>
  function cards(items:Clip[],listId?:string){
    return items.length?<><div className="hub-grid">{items.slice(0,limit).map(v=><article key={v.id}>
      <a href={watch(v,listId)}><div className="hub-thumb"><Image unoptimized width={640} height={360} alt="" src={'/api/v1/videos/'+v.id+'/poster'}/>
        <span>{stamp(Number(v.seconds))}</span></div><strong>{v.title}</strong></a>
      <a href={path('channel',v.channel)}>{channels.find(c=>c.id===v.channel)?.name}</a>
      <time dateTime={v.released}>{v.released}</time>
      <div><a href={path('category',v.category)}>{v.category}</a> · <a href={path('topic',v.topic)}>{v.topic}</a></div>
    </article>)}</div>{items.length>limit&&<button onClick={()=>more(limit+18)}>{t('Show more','আরও দেখুন')}</button>}</>:empty
  }
  const terms=query.trim().toLowerCase().split(/\s+/)
  const results=videos.filter(v=>terms.every(term=>[v.title,v.category,v.topic,channels.find(c=>c.id===v.channel)?.name].join(' ').toLowerCase().includes(term)))
  const labels=[t('Watch Later','পরে দেখুন'),t('History','ইতিহাস'),t('Following','অনুসরণ'),t('Liked','পছন্দ')]
  const indexes:Record<string,[string,string][]>={
    channel:channels.map(c=>[c.id,c.name]),playlist:playlists.map(p=>[p.id,p.name]),
    category:[...new Set(videos.map(v=>v.category))].map(x=>[x,x]),topic:[...new Set(videos.map(v=>v.topic))].map(x=>[x,x])
  }
  const headings:Record<string,string>={browse:t('Free videos','বিনামূল্যের ভিডিও'),category:t('Categories','বিভাগ'),topic:t('Topics','বিষয়'),
    channel:t('Channels','চ্যানেল'),playlist:t('Playlists','প্লেলিস্ট'),personal:t('My videos','আমার ভিডিও'),search:t('Search videos','ভিডিও খুঁজুন'),watch:t('Watch','দেখুন')}
  const heading=view==='watch'?current?.title:view==='channel'?channel?.name:view==='playlist'?list?.name:value
  return <section className="hub30">
    <nav aria-label={t('Video library','ভিডিও সংগ্রহ')}>{['browse','category','topic','channel','playlist','personal'].map(k=>
      <a key={k} href={k==='browse'?'/videos':k==='personal'?'/me/videos':'/videos/'+k} aria-current={view===k?'page':undefined}>{headings[k]}</a>)}</nav>
    <header><h1>{heading||headings[view]}</h1><form action="/videos/search"><input name="q" type="search" maxLength={140} defaultValue={query} aria-label={headings.search}/>
      <button>{t('Search','খুঁজুন')}</button></form></header>
    <p role="status">{message}</p>
    {failed?<button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>:!catalogue?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:
    view==='watch'?current?<>
      {current.stream?<OwnedPlayer key={value} id={current.stream} hub={{start:offset,
        auto:playNow,play:started,end:ended,position:n=>elapsed.current=n}}/>:<Source key={value} video={current} start={Math.min(start,Number(current.seconds)-1)} auto={playNow} play={started} end={ended} position={n=>elapsed.current=n}/>}
      <p><a href={path('channel',current.channel)}>{channel?.name}</a> · {current.released} · {stamp(Number(current.seconds))}</p>
      <div className="hub-tools"><button onClick={()=>{
        const url=new URL(location.href);url.searchParams.set('t',String(elapsed.current));share(url.toString())
        navigator.clipboard?.writeText(url.toString()).catch(()=>{})
      }}>{t('Share at current time','সময়সহ শেয়ার')}</button><ShareWhatsApp path={path('watch',value)} title={current.title}/>
      {member?<>{<button disabled={busy} aria-pressed={prefs?.following.includes(current.channel)??false} onClick={()=>act('follow',current.channel)}>
    {prefs?.following.includes(current.channel)?t('Unfollow','অনুসরণ বন্ধ'):t('Follow','অনুসরণ')}</button>}
        <button disabled={busy} aria-pressed={prefs?.later.includes(value)} onClick={()=>act('later',value)}>{labels[0]}</button>
        {['like','dislike'].map((k,i)=><button disabled={busy} key={k} aria-pressed={reaction===k} onClick={()=>act(reaction===k?'undo':k,value)}>{i?t('Dislike','অপছন্দ'):t('Like','পছন্দ')}</button>)}
        <form onSubmit={e=>{e.preventDefault();void report(String(new FormData(e.currentTarget).get('reason')))}}><select name="reason" aria-label={t('Reason','কারণ')}>
          <option value="broken">{t('Broken link','অকার্যকর লিংক')}</option><option value="rights">{t('Rights','স্বত্ব')}</option><option value="inappropriate">{t('Inappropriate','অনুপযুক্ত')}</option></select>
          <button disabled={busy}>{t('Report','জানান')}</button></form></>:checked&&login}</div>
      {link&&<input readOnly aria-label={t('Share link','শেয়ার লিংক')} value={link} onFocus={e=>e.target.select()}/>}
      {history}
      <Discussion kind="video" topic={value}/>
      <h2>{fromList?.name||t('Related videos','সম্পর্কিত ভিডিও')}</h2>
      {next&&<div className="hub-tools"><a href={watch(next,fromList?.id)}>{t('Next','পরবর্তী')} · {next.title} →</a>
        <label><input type="checkbox" checked={auto} onChange={e=>autoplay(e.target.checked)}/>{t('Autoplay next','পরবর্তীটি নিজে চালান')}</label></div>}
      {cards(queue,fromList?.id)}
    </>:<p role="alert">{t('Video removed or unavailable.','ভিডিও সরানো হয়েছে বা অনুপলব্ধ।')}</p>:
    view==='personal'?prefs?<>{history}<div className="hub-tools">{labels.map((name,i)=><button key={name} aria-pressed={tab===i} onClick={()=>pick(i)}>{name}</button>)}</div>
      {tab===2&&channels.filter(c=>prefs.following.includes(c.id)).map(c=><p key={c.id}><a href={path('channel',c.id)}>{c.name}</a> {<button disabled={busy} aria-pressed={prefs?.following.includes(c.id)??false} onClick={()=>act('follow',c.id)}>
    {prefs?.following.includes(c.id)?t('Unfollow','অনুসরণ বন্ধ'):t('Follow','অনুসরণ')}</button>}</p>)}
      {cards([ordered(prefs.later),ordered(prefs.history),videos.filter(v=>prefs.following.includes(v.channel)),ordered(prefs.reactions.filter(r=>r.value==='like').map(r=>r.video))][tab])}</>:checked&&login:
    view==='search'?cards(results):view==='browse'?cards(videos):!value?(indexes[view]?.length?<ul>{indexes[view].map(([id,name])=><li key={id}><a href={path(view,id)}>{name}</a></li>)}</ul>:empty):
    view==='playlist'?cards(ordered(list?.videos??[]),value):<>
      {view==='channel'&&channel&&member&&<button disabled={busy} aria-pressed={prefs?.following.includes(channel.id)??false} onClick={()=>act('follow',channel.id)}>
    {prefs?.following.includes(channel.id)?t('Unfollow','অনুসরণ বন্ধ'):t('Follow','অনুসরণ')}</button>}
      {cards(videos.filter(v=>view==='channel'?v.channel===value:view==='category'?v.category===value:v.topic===value))}
    </>}
  </section>
}
