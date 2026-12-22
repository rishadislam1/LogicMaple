'use client'

import {useEffect,useRef,useState} from 'react'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {useSettings} from '../../store'
import type {Schema} from '../../articles/model'
import {onForget} from '../../me/reading/session'
import './video.css'

type State=Schema['WatchState']
const progress='/v1/media/video/{id}/progress'
const stamp=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')

type Playback={start?:number;auto:boolean;play:()=>void;end:()=>void;position:(seconds:number)=>void}
export function OwnedPlayer({id,hub}:{id:string;hub?:Playback}){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [clip,show]=useState<Schema['OwnedVideo']>()
  const [status,set]=useState(0)
  const [state,restore]=useState<State>()
  const [notice,say]=useState('')
  const [query,search]=useState('')
  const [time,update]=useState(0)
  const [fallback,fail]=useState(false)
  const [pip,allow]=useState(false)
  const [busy,lock]=useState(false)
  const video=useRef<HTMLVideoElement>(null)
  const last=useRef(0)
  const writing=useRef(false)
  const session=useRef<AbortSignal|null>(null)
  const files='/api/v1/media/video/'+encodeURIComponent(id)+'/files/'
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const close=onForget(()=>{controller.abort();restore(undefined);show(undefined);set(403)})
    async function load(){
      const params={path:{id}}
      const r=await api.GET('/v1/media/video/{id}',{params,signal,cache:'no-store'})
      if(signal.aborted)return
      if(r.data){
        const saved=await api.GET(progress,{params,signal,cache:'no-store'}).catch(()=>undefined)
        if(signal.aborted)return
        restore(saved?.data)
        last.current=Number(saved?.data?.seconds??0)
        allow(!!document.pictureInPictureEnabled)
      }
      show(r.data);set(r.response.status)
    }
    load().catch(()=>{if(!signal.aborted)set(503)})
    return ()=>{controller.abort();close()}
  },[id])
  useEffect(()=>{
    const el=video.current
    if(!clip||!el)return
    let disposed=false
    let hls:import('hls.js').default|undefined
    const src=files+'master.m3u8'
    async function attach(player:HTMLVideoElement){
      if(player.canPlayType('application/vnd.apple.mpegurl')){player.src=src;return}
      const {default:Hls}=await import('hls.js')
      if(disposed)return
      if(!Hls.isSupported()){fail(true);return}
      hls=new Hls({maxBufferLength:12,maxMaxBufferLength:24,backBufferLength:8})
      hls.on(Hls.Events.ERROR,(_,error)=>{
        if(disposed)return
        if(error.response?.code===403||error.response?.code===401){show(undefined);restore(undefined);set(403)}
        else if(error.fatal){hls?.stopLoad();fail(true)}
      })
      hls.loadSource(src)
      hls.attachMedia(player)
    }
    attach(el).catch(()=>{if(!disposed)fail(true)})
    return ()=>{disposed=true;hls?.destroy();el.removeAttribute('src');el.load()}
  },[clip,files])
  function seek(second:number){
    const el=video.current
    if(el&&!fallback&&Number.isFinite(el.duration)){
      el.currentTime=Math.max(0,Math.min(second,el.duration))
      update(el.currentTime)
    }
  }
  async function save(notes=state?.notes){
    const signal=session.current
    if(!signal||signal.aborted||!state||!notes||writing.current||!video.current||!Number.isFinite(video.current.duration))return
    writing.current=true;lock(true)
    const seconds=video.current.currentTime
    try{
      const r=await api.POST(progress,{signal,params:{path:{id}},headers:await eligibilityHeaders(),body:{seconds,notes,revision:state.revision}})
      if(signal.aborted)return
      if(r.data){last.current=seconds;restore(r.data);say(t('Progress saved','সংরক্ষিত'));return true}
      if([401,403].includes(r.response.status)){show(undefined);set(403);restore(undefined);say(t('Access expired','অনুমতি শেষ'));return}
      say(r.response.status===409?t('Saved elsewhere. Reload before editing.','অন্যত্র পরিবর্তিত। আবার খুলুন।'):t('Save failed','সংরক্ষণ ব্যর্থ'))
    }catch{if(!signal.aborted)say(t('Offline. Retry saving.','অফলাইন। আবার চেষ্টা করুন।'))}
    finally{writing.current=false;lock(false)}
  }
  if(!clip)return <section className="lm-video">{!hub&&<h1>{t('Video','ভিডিও')}</h1>}
    <p role="status">{!status?t('Loading…','লোড হচ্ছে…'):[401,403].includes(status)?t('Access denied','অনুমতি নেই'):t('Video unavailable','ভিডিও নেই')}</p>
    {!!status&&<button onClick={()=>location.reload()}>{t('Retry','আবার চেষ্টা')}</button>}</section>
  const matches=clip.captions.filter(c=>c.text.toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="lm-video">{!hub&&<h1 lang={clip.language}>{clip.title}</h1>}
    <div className="screen"><video controls playsInline tabIndex={0} preload="metadata" ref={video} aria-label={clip.title}
      poster={files+'poster.jpg'} autoPlay={hub?.auto} onPlaying={hub?.play} onEnded={hub?.end}
      onLoadedMetadata={()=>seek(hub?.start??last.current)} onError={()=>fail(true)}
      onTimeUpdate={e=>{const now=e.currentTarget.currentTime;update(now);hub?.position(Math.floor(now));if(!e.currentTarget.paused&&Math.abs(now-last.current)>=15){last.current=now;void save()}}}
      onPause={()=>void save()} onKeyDown={e=>{
        if(e.altKey||e.ctrlKey||e.metaKey)return
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(time+(e.key==='ArrowRight'?5:-5))}
      }}>
      <track kind="captions" srcLang={clip.language} label={clip.language} src={files+'captions.vtt'} default/>
    </video></div>
    {fallback?<p role="alert">{t('Playback unavailable. Read the transcript below.','ভিডিও চলছে না। নিচে লেখা পড়ুন।')} <button onClick={()=>location.reload()}>{t('Retry','আবার চেষ্টা')}</button></p>:
    <div className="controls">
      <label>{t('Speed','গতি')}<select defaultValue="1" onChange={e=>{if(video.current)video.current.playbackRate=Number(e.target.value)}}>
        {[.5,.75,1,1.25,1.5,2].map(n=><option value={n} key={n}>{n}×</option>)}</select></label>
      <button onClick={()=>video.current?.requestFullscreen?.().catch(()=>say(t('Fullscreen unavailable','পূর্ণপর্দা অনুপলব্ধ')))}>{t('Full screen','পূর্ণ পর্দা')}</button>
      {pip&&<button onClick={()=>video.current?.requestPictureInPicture().catch(()=>say(t('Picture-in-picture unavailable','অনুপলব্ধ')))}>{t('Picture in picture','ছোট পর্দা')}</button>}
    </div>}
    <h2>{t('Chapters','অধ্যায়')}</h2>
    {clip.chapters.map(c=><button disabled={fallback} key={c.second} onClick={()=>seek(Number(c.second))}>{stamp(Number(c.second))} · {c.title}</button>)}
    <div className="video-columns"><section><h2>{t('Transcript','প্রতিলিপি')}</h2>
      <label>{t('Search captions','ক্যাপশন খুঁজুন')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      {!matches.length&&<p role="status">{t('No matches','ফল নেই')}</p>}
      <ol lang={clip.language}>{matches.map(c=><li key={c.start}>
        <button disabled={fallback} aria-current={time>=Number(c.start)&&time<Number(c.end)?'true':undefined}
          onClick={()=>seek(Number(c.start))}>{stamp(Number(c.start))} · {c.text}</button></li>)}</ol>
    </section>
    <section><h2>{t('Private notes','ব্যক্তিগত নোট')}</h2>
      {state?<><form onSubmit={async e=>{
        e.preventDefault()
        const form=e.currentTarget
        const text=String(new FormData(form).get('note')).trim()
        if(text&&await save([...state.notes,{second:Math.floor(time),text}]))form.reset()
      }}><label>{stamp(time)}<textarea aria-label={t('Note','নোট')} name="note" required maxLength={1000}/></label>
        <button disabled={busy||fallback||state.notes.length>=100}>{t('Add note','নোট রাখুন')}</button></form>
        <button disabled={busy||fallback} onClick={()=>void save()}>{t('Save position','অবস্থান রাখুন')}</button>
        {state.notes.map((n,i)=><div key={i}><button disabled={fallback} onClick={()=>seek(Number(n.second))}>{stamp(Number(n.second))} · {n.text}</button>
          <button disabled={busy||fallback} onClick={()=>void save(state.notes.filter((_,j)=>j!==i))}>{t('Delete','মুছুন')}</button></div>)}</>:
        <a href="/auth/sign-in">{t('Sign in for notes and resume','নোট রাখতে সাইন ইন করুন')}</a>}
      <p role="status">{notice}</p>
    </section></div>
  </section>
}

export function ExternalVideo({youtubeId,permitted,title}:{youtubeId:string;permitted:boolean;title:string}){
  const [consent,accept]=useState('')
  const bn=useSettings().language==='bn'
  if(!permitted||!/^[-_a-zA-Z0-9]{11}$/.test(youtubeId))return <p>{bn?'ভিডিও নেই':'Video unavailable'}</p>
  return consent===youtubeId?<iframe title={title} referrerPolicy="strict-origin-when-cross-origin"
    src={'https://www.youtube-nocookie.com/embed/'+youtubeId} allow="fullscreen; picture-in-picture" allowFullScreen/>:
    <button onClick={()=>accept(youtubeId)}>{bn?'YouTube থেকে লোড করুন':'Load from YouTube'} · {title}</button>
}
