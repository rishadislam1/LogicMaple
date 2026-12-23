'use client'
import {Discussion} from '../community/thread'
import {useEffect,useState,useRef} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {useSettings} from '../store'
import {OwnedPlayer} from '../media/player/player'
import {download,ticket} from '../media/access'
import {onForget} from '../me/reading/session'
import {ShareWhatsApp} from '../updates/share'
import './academy.css'
import {AddItem} from '../cart/items'

type Offer=Schema['CourseOffer']
const link=(o:Offer)=>'/courses/'+(o.includes.length?'bundle/':'')+o.id
const wishlist='/v1/courses/wishlist'
export function Storefront({initial,first,second}:{initial?:Offer[];first:string;second:string}){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [offers,show]=useState(initial)
  const [saved,keep]=useState<string[]>()
  const [checked,check]=useState(false)
  const [content,read]=useState<Schema['CourseDraft']>()
  const [message,say]=useState('')
  const [error,fail]=useState(false)
  const [busy,lock]=useState(false)
  const [query,search]=useState('')
  const [level,filter]=useState('')
  const [limit,more]=useState(12)
  const [playing,play]=useState(second==='preview')
  const [active,select]=useState('')
  const session=useRef<AbortSignal|undefined>(undefined)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();keep(undefined);read(undefined);check(true)})
    if(!initial)api.GET('/v1/courses',{signal,cache:'no-store'}).then(r=>{if(!signal.aborted){show(r.data);fail(!r.data)}}).catch(()=>fail(true))
    api.GET(wishlist,{signal,cache:'no-store'}).then(r=>{if(!signal.aborted)keep(r.data)}).catch(()=>{}).finally(()=>check(true))
    return ()=>{controller.abort();clear()}
  },[initial])
  const id=first==='bundle'?second:first
  const selected=offers?.find(o=>o.id===id)
  const detail=!!first&&!['wishlist','subject','instructor'].includes(first)
  const wish=first==='wishlist'
  const items=(offers??[]).filter(o=>(!wish||saved?.includes(o.id))&&(first!=='subject'||o.subject===second)&&
    (first!=='instructor'||o.teacher===second)&&(!level||o.level===level)&&[o.title,o.subject,o.teacher].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const sign=<a href="/auth/sign-in">{t('Sign in to save courses','সংরক্ষণ করতে সাইন ইন করুন')}</a>
  const login=t('Access requires an active course entitlement.','কোর্সে সক্রিয় প্রবেশাধিকার প্রয়োজন।')
  async function open(){
    lock(true)
    try{
      const r=await api.GET('/v1/courses/{id}/content',{params:{path:{id}},cache:'no-store',signal:session.current})
      if(!session.current?.aborted){read(r.data);say(r.data?'':login)}
    }catch{say(t('Could not load. Retry.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function heart(o:Offer){
    const chosen=saved?.includes(o.id)
    return saved?<button aria-pressed={chosen} disabled={busy} onClick={async()=>{
      lock(true)
      try{
        const r=await api.POST(wishlist,{signal:session.current,headers:await eligibilityHeaders(),body:{id:o.id,save:!chosen}})
        if(!r.data)throw Error()
        if(!session.current?.aborted){keep(r.data);say(t('Wishlist updated','তালিকা হালনাগাদ হয়েছে'))}
      }catch{say(t('Could not save','সংরক্ষণ হয়নি'))}finally{lock(false)}
    }}>{chosen?t('♥ Saved','♥ সংরক্ষিত'):t('♡ Save','♡ রাখুন')}</button>:checked&&sign
  }
  const price=(o:Offer)=>o.prices.map(p=>p.currency+' '+Number(p.amount).toLocaleString(bn?'bn-BD':'en')).join(' · ')
  const lesson=content?.sections.flatMap(s=>s.lessons).find(l=>l.id===active)
  return <section className="academy">
    <nav><a href="/courses">LogicMaple Academy</a><a href="/cart">{t('Cart','কার্ট')}</a><a href="/courses/wishlist">{t('Wishlist','পছন্দের তালিকা')}</a>
      <a href="/studio">{t('Instructor studio','প্রশিক্ষক স্টুডিও')}</a></nav>
    <header className="academy-hero"><strong>{t('ACADEMY / Practical skills','একাডেমি / ব্যবহারিক দক্ষতা')}</strong>
      <h1>{selected?.title||(wish?t('Wishlist','পছন্দের তালিকা'):second||t('Courses and bundles','কোর্স ও বান্ডেল'))}</h1>
      <p>{selected?.summary||t('Learn with LogicMaple instructors. One-time course prices, with free previews.','লজিকম্যাপল প্রশিক্ষকদের সঙ্গে শিখুন। এককালীন মূল্য ও বিনামূল্যে প্রিভিউ।')}</p>
      {!detail&&<a href="/programmes">{t('Looking for university programmes?','বিশ্ববিদ্যালয়ের প্রোগ্রাম খুঁজছেন?')} ↗</a>}
    </header>
    <p role="status">{message}</p>
    {error?<button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>:!offers||wish&&!checked?<p>{t('Loading…','লোড হচ্ছে…')}</p>:
      detail?<>{selected?<><div className="academy-bar"><strong>{price(selected)}</strong>{heart(selected)}<AddItem offer={selected}/><ShareWhatsApp path={link(selected)} title={selected.title}/>
        {selected.preview&&<button className="primary" onClick={()=>play(!playing)}>{playing?t('Close preview','বন্ধ করুন'):t('Free preview','ফ্রি প্রিভিউ')}</button>}</div>
        <p>{selected.language.toUpperCase()} · {selected.level} · {selected.minutes} {t('minutes','মিনিট')} · {t('Edition','সংস্করণ')} {selected.edition}</p>
        {selected.preview&&playing&&<OwnedPlayer id={selected.preview}/>}
        <h2><a href={'/courses/instructor/'+encodeURIComponent(selected.teacher)}>{selected.teacher}</a></h2><p>{selected.bio}</p>
        <a href={'/courses/subject/'+encodeURIComponent(selected.subject)}>{selected.subject}</a>
        <h2>{t('What you’ll learn','যা শিখবেন')}</h2><ul>{selected.outcomes.map((x,i)=><li key={i}>{x}</li>)}</ul>
        <h2>{t('Prerequisites','পূর্বশর্ত')}</h2><p>{selected.prerequisites.join(' · ')||t('None','নেই')}</p>
        <h2>{selected.includes.length?t('Included courses','অন্তর্ভুক্ত কোর্স'):t('Curriculum','পাঠ্যক্রম')}</h2>
        {selected.includes.map(k=><p key={k}><a href={'/courses/'+k}>{offers.find(o=>o.id===k)?.title}</a></p>)}
        {selected.outline.map((s,i)=><details key={i}><summary>{s.title}</summary><ol>{s.lessons.map((x,j)=><li key={j}>{x}</li>)}</ol></details>)}
        {selected.faq.map((f,i)=><details key={i}><summary>{f.question}</summary><p>{f.answer}</p></details>)}</>:<p>{t('Unavailable in the catalogue.','তালিকায় নেই।')}</p>}
        {selected&&!selected.includes.length&&<Discussion kind="review" topic={selected.id}/>}
        {!selected?.includes.length&&<button disabled={busy} onClick={open}>{t('Open enrolled course','ভর্তি হওয়া কোর্স খুলুন')}</button>}
        {content&&<section><h2>{content.title}</h2>
          <a href={'/me/learning/'+content.id}>{t('Continue learning','পড়া চালিয়ে যান')} →</a>{content.sections.map((s,i)=><div key={i}><h3>{s.title}</h3>
          {s.lessons.map(l=><button key={l.id} disabled={!l.body&&!l.video&&!l.book} onClick={()=>select(l.id)}>{l.title} · {l.minutes} min</button>)}</div>)}
          {lesson&&<article><h3>{lesson.title}</h3><p style={{whiteSpace:'pre-wrap'}}>{lesson.body}</p>
            {lesson.book&&<a href={'/tutorials/'+lesson.book}>{t('Read book','বই পড়ুন')}</a>}
            {lesson.video&&<OwnedPlayer key={lesson.video} id={lesson.video}/>}
            {lesson.resources.map((r,i)=><button key={r} onClick={()=>ticket(r,'original').then(download).catch(()=>say(login))}>{t('Resource','উপকরণ')} {i+1} ↓</button>)}</article>}
        </section>}</>:wish&&!saved?sign:<>
        <div className="academy-bar"><input type="search" aria-label={t('Search courses','কোর্স খুঁজুন')} placeholder={t('Search courses','কোর্স খুঁজুন')} value={query} onChange={e=>search(e.target.value)}/>
          <select aria-label={t('Level','স্তর')} value={level} onChange={e=>filter(e.target.value)}><option value="">{t('All levels','সব স্তর')}</option>{['beginner','intermediate','advanced'].map(l=><option key={l}>{l}</option>)}</select></div>
        {!items.length&&<p>{t('No matching courses.','কোনো কোর্স নেই।')}</p>}
        <div className="academy-grid">{items.slice(0,limit).map(o=><article key={o.id}>
          <small>{o.includes.length?t('Bundle','বান্ডেল'):o.subject} · {o.language.toUpperCase()}</small>
          <h2><a href={link(o)}>{o.title}</a></h2><p>{o.teacher} · {o.minutes} {t('min','মিনিট')}</p>
          <p>{o.summary.slice(0,160)}</p><div className="academy-bar"><strong>{price(o)}</strong>{heart(o)}<AddItem offer={o}/></div>
        </article>)}</div>{items.length>limit&&<button onClick={()=>more(limit+12)}>{t('Show more','আরও দেখুন')}</button>}</>}
  </section>
}
