'use client'
import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react'
import {useRouter} from 'next/navigation'
import {useSettings} from '../store'
import './folio.css'

type Edge={allowed:true;href:string}|{allowed:false}
type Props={title:string;page:number;total:number;previous?:Edge;next?:Edge;children:ReactNode;end?:ReactNode;personal?:ReactNode}
const defaults={theme:'auto',font:'serif',spacing:'normal',motion:true,focus:false}
const preference='lm-reading-v1'
const interactive='input,select,textarea,button,a,summary,form,[contenteditable],audio,video,[role="slider"]'
function subscribe(sync:()=>void){
  window.addEventListener(preference,sync)
  document.addEventListener('fullscreenchange',sync)
  return ()=>{
    window.removeEventListener(preference,sync)
    document.removeEventListener('fullscreenchange',sync)
  }
}
function snapshot(){
  try{return sessionStorage.getItem(preference)??''}catch{return ''}
}
function read(raw:string|null):typeof defaults{
  try{return raw?{...defaults,...JSON.parse(raw)}:defaults}catch{return defaults}
}
function permitted(edge?:Edge){
  return edge?.allowed&&/^\/(?!\/)/.test(edge.href)&&!edge.href.includes('\\')?edge.href:undefined
}

export function Folio({title,page,total,previous,next,children,end,personal}:Props){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const router=useRouter()
  const root=useRef<HTMLElement>(null)
  const layer=useRef<HTMLDivElement>(null)
  const raw=useSyncExternalStore(subscribe,snapshot,()=>null)
  const ready=raw!==null
  const [local,set]=useState<typeof defaults>()
  const options=local??read(raw)
  const full=useSyncExternalStore(subscribe,()=>!!document.fullscreenElement,()=>false)
  const [error,warn]=useState(false)
  const prev=permitted(previous),following=permitted(next)
  function update(patch:Partial<typeof defaults>){
    const value={...options,...patch}
    try{
      sessionStorage.setItem(preference,JSON.stringify(value))
      window.dispatchEvent(new Event(preference))
    }catch{set(value)}
  }
  useEffect(()=>{
    const box=root.current!
    try{
      if(sessionStorage.getItem('lm-turn')===location.pathname+location.search){
        sessionStorage.removeItem('lm-turn')
        box.focus()
        box.scrollIntoView({block:'start'})
      }
    }catch{/* Storage may be disabled. */}

  },[title,page])
  useEffect(()=>{
    if(!ready||(!prev&&!following))return
    const box=root.current!,host=layer.current!
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    const print=matchMedia('print')
    const controller=new AbortController()
    const opts={signal:controller.signal}
    for(const href of [prev,following])if(href)router.prefetch(href)
    let busy=false,frame=0,serial=0,progress=0,side=0,loading=false
    let drag:{id:number;x:number;y:number}|undefined
    let mesh:ReturnType<typeof import('./paper').paper>
    function clear(){
      serial++
      cancelAnimationFrame(frame)
      mesh?.dispose()
      mesh=undefined
      loading=false
      progress=side=0
      drag=undefined
      delete box.dataset.turning
    }
    function cancel(){
      if(!busy)clear()
    }
    function go(href:string){
      if(busy||controller.signal.aborted)return
      busy=true
      clear()
      try{sessionStorage.setItem('lm-turn',href)}catch{/* Native navigation still works. */}
      router.push(href)
    }
    const target=(dir:number)=>dir===1?following:prev
    function show(dir:number,value:number,finish:boolean){
      const href=target(dir)
      if(!href||busy)return
      if(!options.motion||reduced.matches||print.matches){if(finish)go(href);return}
      if(side&&side!==dir)clear()
      side=dir
      progress=value
      const token=serial
      if(finish)box.dataset.turning='true'
      function render(){
        if(token!==serial)return
        try{mesh?.draw(progress)}catch{if(box.dataset.turning)go(href!);else clear()}
      }
      function animate(){
        const start=performance.now(),from=progress
        function tick(now:number){
          if(token!==serial)return
          const u=Math.min(1,(now-start)/Math.max(130,450*(1-from)))
          progress=from+(1-from)*u*u*(3-2*u)
          render()
          if(token!==serial)return
          if(u===1)go(href!)
          else frame=requestAnimationFrame(tick)
        }
        frame=requestAnimationFrame(tick)
      }
      if(mesh){if(finish)animate();else render();return}
      if(loading)return
      loading=true
      import('./paper').then(({paper})=>{
        if(token!==serial)return
        mesh=paper(host,dir)
        if(!mesh)throw Error('No WebGL')
        if(box.dataset.turning)animate()
        else render()
      }).catch(()=>{
        if(token===serial){if(box.dataset.turning)go(href);else clear()}
      })
    }
    function turn(dir:number){
      if(!box.dataset.turning&&!busy)show(dir,progress,true)
    }
    box.addEventListener('click',event=>{
      const anchor=(event.target as Element).closest<HTMLAnchorElement>('a[data-turn]')
      if(!anchor||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
      event.preventDefault()
      turn(Number(anchor.dataset.turn))
    },opts)
    box.addEventListener('keydown',event=>{
      if(event.key==='Escape'){cancel();return}
      if(event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey||event.repeat||
        (event.target as Element).closest(interactive))return
      const dir=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0
      if(dir&&target(dir)){event.preventDefault();turn(dir)}
    },opts)
    box.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button||busy||box.dataset.turning||(event.target as Element).closest(interactive))return
      const rect=box.getBoundingClientRect()
      if(event.pointerType==='mouse'&&Math.min(event.clientX-rect.left,rect.right-event.clientX)>32)return
      drag={id:event.pointerId,x:event.clientX,y:event.clientY}
      box.setPointerCapture(event.pointerId)
    },opts)
    box.addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id)return
      const dx=drag.x-event.clientX
      if(Math.abs(event.clientY-drag.y)>Math.max(14,Math.abs(dx))){cancel();return}
      if(Math.abs(dx)>10)show(Math.sign(dx),Math.min(.94,Math.abs(dx)/box.clientWidth),false)
    },opts)
    box.addEventListener('pointerup',event=>{
      if(!drag||event.pointerId!==drag.id)return
      const dx=drag.x-event.clientX,dy=drag.y-event.clientY
      drag=undefined
      if(Math.abs(dx)>Math.max(Math.abs(dy),Math.min(90,box.clientWidth*.2))&&target(Math.sign(dx)))turn(Math.sign(dx))
      else cancel()
    },opts)
    box.addEventListener('pointercancel',cancel,opts)
    window.addEventListener('resize',cancel,opts)
    window.addEventListener('popstate',cancel,opts)
    window.addEventListener('beforeprint',cancel,opts)
    reduced.addEventListener('change',cancel,opts)
    return ()=>{controller.abort();clear()}
  },[prev,following,page,ready,router,options.motion])
  const label=title+' · '+page+' / '+total
  return <section className="folio" ref={root} tabIndex={0} aria-label={label}
    data-paper={options.theme} data-face={options.font} data-space={options.spacing} data-focus={options.focus}>
    <div className="folio-bar"><span role="status" aria-live="polite">{label}</span>
      {ready&&<details><summary>{t('Reading settings','পাঠের সেটিংস')}</summary>
        <div className="folio-options">
          <label>{t('Paper','পটভূমি')}<select value={options.theme} onChange={e=>update({theme:e.target.value})}>
            <option value="auto">{t('Site','সাইট')}</option><option value="mist">{t('Mist','হালকা')}</option><option value="night">{t('Midnight','গাঢ়')}</option></select></label>
          <label>{t('Font','ফন্ট')}<select value={options.font} onChange={e=>update({font:e.target.value})}><option value="serif">Serif</option><option value="sans">Sans</option></select></label>
          <label>{t('Spacing','ব্যবধান')}<select value={options.spacing} onChange={e=>update({spacing:e.target.value})}>
            <option value="normal">{t('Normal','স্বাভাবিক')}</option><option value="wide">{t('Wide','বেশি')}</option></select></label>
          <label><input type="checkbox" checked={options.motion} onChange={e=>update({motion:e.target.checked})}/>{t('Page turns','পাতা ওল্টানো')}</label>
          <label><input type="checkbox" checked={options.focus} onChange={e=>update({focus:e.target.checked})}/>{t('Reading mode','পাঠ মোড')}</label>
          {document.fullscreenEnabled&&<button type="button" onClick={()=>{warn(false);(full?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>warn(true))}}>
            {full?t('Exit full screen','পূর্ণ পর্দা বন্ধ'):t('Full screen','পূর্ণ পর্দা')}</button>}
          {error&&<span role="alert">{t('Full screen unavailable','পূর্ণ পর্দা অনুপলব্ধ')}</span>}
        </div>
      </details>}
    </div>
    <div className="folio-copy">{children}</div>
    <nav aria-label={t('Turn page','পাতা বদল')}>
      {prev&&<a data-turn="-1" href={prev}>{t('← Previous','← আগের')}</a>}
      {following?<a data-turn="1" href={following}>{t('Next →','পরবর্তী →')}</a>:next&&!next.allowed?<span>{t('Locked lesson','লক করা পাঠ')}</span>:end}
    </nav>
    {personal}
    <div className="folio-layer" aria-hidden="true" ref={layer}/>
  </section>
}
