'use client'
import {useEffect,useRef,useState} from 'react'
import type {Schema} from '../articles/model'
import {useSettings} from '../store'

type YTPlayer={destroy:()=>void;getCurrentTime:()=>number}
type Youtube={Player:new(el:HTMLElement,config:object)=>YTPlayer}
let loading:Promise<Youtube>|undefined

function youtube(){
  if(!loading)loading=new Promise<Youtube>((resolve,reject)=>{
    const w=window as Window & {YT?:Youtube;onYouTubeIframeAPIReady?:()=>void}
    if(w.YT?.Player){resolve(w.YT);return}
    const script=document.createElement('script')
    const timer=setTimeout(()=>reject(Error('Timeout')),10000)
    script.src='https://www.youtube.com/iframe_api'
    script.onerror=()=>{clearTimeout(timer);reject(Error('Blocked'))}
    const previous=w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);previous?.();if(w.YT?.Player)resolve(w.YT);else reject(Error('Unavailable'))}
    document.head.append(script)
  }).catch(error=>{loading=undefined;throw error})
  return loading
}

export function Source({video,start,play,end,auto,position}:{video:Schema['HubVideo'];start:number;play:()=>void;end:()=>void;auto:boolean;position:(n:number)=>void}){
  const bn=useSettings().language==='bn'
  const [consent,allow]=useState(false)
  const [failed,fail]=useState(false)
  const host=useRef<HTMLDivElement>(null)
  const events=useRef({play,end,position})
  useEffect(()=>{events.current={play,end,position}},[play,end,position])
  const yt=video.youtube
  const valid=!!yt&&/^[\w-]{11}$/.test(yt)
  useEffect(()=>{
    if(!valid||!consent||!host.current||failed)return
    const box=host.current
    let cancelled=false,player:YTPlayer|undefined,timer:number|undefined
    const ready=window.setTimeout(()=>{if(!cancelled)fail(true)},18000)
    youtube().then(api=>{
      if(cancelled)return
      const target=document.createElement('div')
      box.replaceChildren(target)
      player=new api.Player(target,{host:'https://www.youtube-nocookie.com',videoId:yt,
        playerVars:{start,origin:location.origin,playsinline:1,autoplay:auto?1:0},
        events:{
          onReady:()=>{clearTimeout(ready);timer=window.setInterval(()=>events.current.position(Math.floor(player?.getCurrentTime()??0)),1000)},
          onError:()=>{if(!cancelled)fail(true)},
          onStateChange:({data}:{data:number})=>{if(!cancelled){if(data===1)events.current.play();if(data===0)events.current.end()}}
        }})
    }).catch(()=>{if(!cancelled)fail(true)})
    return ()=>{cancelled=true;clearTimeout(ready);clearInterval(timer);player?.destroy();box.replaceChildren()}
  },[consent,valid,yt,start,auto,failed])
  if(failed||(!video.asset&&!valid))return <p role="alert">{bn?'ভিডিও সরানো হয়েছে বা চালানো যাচ্ছে না।':'This video was removed or playback is blocked.'}
    {valid&&<a href={'https://www.youtube.com/watch?v='+yt+'&t='+start+'s'}>{bn?'YouTube-এ খুলুন':'Open on YouTube'}</a>} <button onClick={()=>fail(false)}>{bn?'আবার চেষ্টা':'Retry'}</button></p>
  if(video.asset)return <video controls playsInline autoPlay={auto} aria-label={video.title} poster={'/api/v1/videos/'+video.id+'/poster'}
    src={'/api/v1/videos/'+video.id+'/play'} onLoadedMetadata={e=>{e.currentTarget.currentTime=Math.min(start,e.currentTarget.duration||0)}}
    onPlaying={play} onEnded={end} onTimeUpdate={e=>position(Math.floor(e.currentTarget.currentTime))} onError={()=>fail(true)}/>
  return <div className="tube">{consent?<div ref={host}/>:<>
    <p>{bn?'লোড করলে YouTube আপনার ব্রাউজারের তথ্য পাবে।':'Loading the player shares browser information with YouTube.'}</p>
    <button onClick={()=>allow(true)}>{bn?'YouTube লোড করুন':'Load YouTube player'}</button></>}
    <a target="_blank" rel="noopener noreferrer" href={'https://www.youtube.com/watch?v='+yt+'&t='+start+'s'}>{bn?'YouTube-এ খুলুন':'Open on YouTube'} ↗</a>
  </div>
}
