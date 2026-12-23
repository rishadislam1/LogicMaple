'use client'
import {Discussion} from '../community/thread'
import {useEffect,useState,useRef} from 'react'
import type {Schema} from '../articles/model'
import {api,eligibilityHeaders} from '../eligibility/client'
import {useSettings} from '../store'
import {onForget} from '../me/reading/session'
import {OwnedPlayer} from '../media/player/player'
import './academy.css'
import {ExamDesk} from '../assessments/desk'

function Reports({bn}:{bn:boolean}){
  const [rows,set]=useState<Schema['ClassReport'][]>()
  const [error,fail]=useState(false)
  const request=useRef<AbortController|null>(null)
  useEffect(()=>{
    const clear=onForget(()=>{request.current?.abort();set(undefined)})
    return ()=>{clear();request.current?.abort()}
  },[])
  async function load(){
    request.current?.abort()
    const controller=new AbortController()
    request.current=controller
    const {signal}=controller
    fail(false)
    try{
      const r=await api.GET('/v1/courses/studio/progress',{signal,cache:'no-store'})
      if(!signal.aborted){set(r.data);fail(!r.data)}
    }catch{if(!signal.aborted)fail(true)}
  }
  return <section><button onClick={load}>{bn?'অগ্রগতি প্রতিবেদন':'View completion report'}</button>
    {error&&<p role="alert">{bn?'আবার চেষ্টা করুন':'Unable to load. Try again.'}</p>}
    {rows?.length===0&&<p>{bn?'এখনও কেউ শুরু করেননি':'No recorded starts yet.'}</p>}
    {rows?.map(r=><details key={r.product+r.edition}><summary>{r.title} · #{r.edition} · {r.finished}/{r.learners} {bn?'সম্পন্ন':'completed'} · {r.average}% {bn?'গড় অগ্রগতি':'mean progress'}</summary>
      <p>{bn?'শিক্ষার্থী অগ্রগতি':'Individual progress (anonymous)'} · {r.progress.join('%, ')}%</p></details>)}</section>
}

type Draft=Schema['CourseDraft']
type Version=Schema['CourseVersion']
const studio='/v1/courses/studio'
const blank={id:'',name:'',bio:'',active:true,revision:0}
export function Builder({admin=false}:{admin?:boolean}){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [space,set]=useState<Schema['CourseWorkspace']>()
  const [draft,change]=useState<Draft>()
  const [person,teacher]=useState<Schema['TeacherProfile']>(blank)
  const [assets,pick]=useState<Schema['CourseAsset'][]>([])
  const [offers,list]=useState<Schema['CourseOffer'][]>([])
  const [query,search]=useState('')
  const [status,filter]=useState('')
  const [limit,more]=useState(12)
  const [preview,show]=useState(false)
  const [note,feedback]=useState('')
  const [date,schedule]=useState('')
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const [dirty,mark]=useState(false)
  const session=useRef<AbortSignal|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();set(undefined);change(undefined);say('Access expired')})
    api.GET(studio,{signal,cache:'no-store'}).then(r=>{
      if(signal.aborted)return
      if(r.data&&(!admin||r.data.admin))set(r.data)
      else say([401,403].includes(r.response.status)||r.data?'Access denied · অনুমতি নেই':'Unavailable · অনুপলব্ধ')
    }).catch(()=>{if(!signal.aborted)say('Offline · অফলাইন')})
    api.GET('/v1/courses',{signal}).then(r=>{if(r.data&&!signal.aborted)list(r.data)}).catch(()=>{if(!signal.aborted)say('Catalogue unavailable')})
    return ()=>{controller.abort();clear()}
  },[admin])
  const title=admin?t('Academy management','একাডেমি পরিচালনা'):t('Instructor studio','প্রশিক্ষক স্টুডিও')
  if(!space)return <section className="academy"><h1>{title}</h1><p role="status">{message||t('Loading…','লোড হচ্ছে…')}</p>
    {message&&<a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a>}</section>
  const {teachers,versions}=space
  const latest=versions.filter((v,i)=>versions.findIndex(x=>x.id===v.id)===i)
  const visible=latest.filter(v=>(!status||status===v.state)&&v.title.toLowerCase().includes(query.toLowerCase()))
  const history=versions.filter(v=>v.id===draft?.id)
  const current=history[0]
  const failed=t('Check your input and access. Retry.','তথ্য ও অনুমতি যাচাই করুন।')
  const saved=t('Saved','সংরক্ষিত')
  const ok=()=>!dirty||confirm(t('Discard unsaved edits?','অসম্পাদিত পরিবর্তন বাদ দেবেন?'))
  async function run(fn:(signal:AbortSignal)=>Promise<void>){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    lock(true);say('')
    try{await fn(signal)}catch{if(!signal.aborted)say(failed)}finally{lock(false)}
  }
  function load(v:Version){
    if(!ok())return
    void run(async signal=>{
      const params={path:{id:v.id,revision:Number(v.revision)}}
      const r=await api.GET('/v1/courses/studio/{id}/{revision}',{params,signal})
      const files=await api.GET('/v1/courses/studio/{id}/assets',{params:{path:{id:v.id}},signal})
      if(!r.data||!files.data||signal.aborted)throw Error()
      change(r.data);pick(files.data);show(false);feedback('');schedule('');mark(v.revision!==latest.find(x=>x.id===v.id)?.revision)
    })
  }
  function save(action:string){
    if(!draft||!space||action==='archive'&&!confirm(t('Archive this listing?','তালিকা থেকে সরাবেন?')))return
    const item=draft
    void run(async signal=>{
      const r=await api.POST(studio,{headers:await eligibilityHeaders(),signal,body:{draft:item,expected:current?.revision??0,action,feedback:note,release:date?new Date(date).toISOString():null}})
      if(signal.aborted)return
      if(!r.data){say(r.response.status===409?t('Revision changed. Reload.','আবার খুলুন।'):(r.error as {title?:string})?.title||failed);return}
      const v=r.data
      set({...space,versions:[v,...versions]});mark(false);say(saved+' · '+v.state);schedule('');feedback('')
      change({...item,id:v.id})
      if(!current){
        const files=await api.GET('/v1/courses/studio/{id}/assets',{params:{path:{id:v.id}},signal})
        if(files.data&&!signal.aborted)pick(files.data)
      }
    })
  }
  function edit(fn:(d:Draft)=>void){
    if(!draft)return
    const next=structuredClone(draft);fn(next);change(next);mark(true)
  }
  function order(i:number,get:(d:Draft)=>unknown[]){
    function move(j:number){edit(d=>{const rows=get(d);const [x]=rows.splice(i,1);if(j>=0)rows.splice(j,0,x)})}
    return <div className="academy-bar"><button disabled={!i} onClick={()=>move(i-1)}>{t('Move up','উপরে')}</button>
      <button disabled={!draft||i+1===get(draft).length} onClick={()=>move(i+1)}>{t('Move down','নিচে')}</button>
      <button onClick={()=>move(-1)}>{t('Remove','সরান')}</button></div>
  }
  const field=(label:string,value:string|number,fn:(d:Draft,v:string)=>void,kind='text')=><label>{label}
    {kind==='long'?<textarea rows={4} value={value} onChange={e=>edit(d=>fn(d,e.target.value))}/>:<input type={kind} value={value} onChange={e=>edit(d=>fn(d,e.target.value))}/>}</label>
  const video=(kind:string,value:string|null,fn:(d:Draft,v:string|null)=>void)=><label>{kind==='preview'?t('Public preview','প্রিভিউ'):t('Paid video','পেইড ভিডিও')}
    <select value={value??''} onChange={e=>edit(d=>fn(d,e.target.value||null))}><option value="">—</option>
      {assets.filter(f=>f.kind===kind).map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
  return <section className="academy"><title>{title}</title><nav><a href="/courses">LogicMaple Academy</a>{space.admin&&<a href="/admin/learning">{t('Administration','প্রশাসন')}</a>}</nav>
    <h1>{title}</h1><Reports bn={bn}/><ExamDesk/><p role="status" className="academy-status">{message}</p>
    {draft&&!draft.includes.length&&history.some(v=>v.state==='approved')&&<Discussion kind="qa" topic={draft.id}/>}
    <fieldset disabled={busy}>
    {admin&&<details><summary>{t('Manage instructors','প্রশিক্ষক পরিচালনা')}</summary>
      {teachers.map(p=><button key={p.id} onClick={()=>teacher(p)}>{p.name} {p.active?'':'· inactive'}</button>)}
      <button onClick={()=>teacher(blank)}>{t('New instructor','নতুন প্রশিক্ষক')}</button>
      <label>{t('Instructor account UUID','অ্যাকাউন্ট আইডি')}<input disabled={!!person.revision} value={person.id} onChange={e=>teacher({...person,id:e.target.value})}/></label>
      <label>{t('Public name','নাম')}<input value={person.name} onChange={e=>teacher({...person,name:e.target.value})}/></label>
      <label>{t('Biography','পরিচিতি')}<textarea value={person.bio} onChange={e=>teacher({...person,bio:e.target.value})}/></label>
      <label><input type="checkbox" checked={person.active} onChange={e=>teacher({...person,active:e.target.checked})}/>{t('Active','সক্রিয়')}</label>
      <button onClick={()=>run(async signal=>{
        const r=await api.POST('/v1/courses/studio/instructors',{headers:await eligibilityHeaders(),body:person,signal})
        if(!r.data||signal.aborted)throw Error()
        teacher(r.data);set({...space,teachers:[r.data,...teachers.filter(p=>p.id!==person.id)]});say(saved)
      })}>{t('Save instructor','প্রশিক্ষক সংরক্ষণ')}</button></details>}
    <div className="academy-bar"><input aria-label={t('Find course','কোর্স খুঁজুন')} placeholder={t('Find course','কোর্স খুঁজুন')} value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label={t('Status','অবস্থা')} value={status} onChange={e=>filter(e.target.value)}><option value="">{t('All states','সব অবস্থা')}</option>
        {['draft','review','returned','approved','archived'].map(x=><option key={x}>{x}</option>)}</select>
      <button className="primary" disabled={!teachers.some(x=>x.active)} onClick={()=>{
        if(!ok())return
        change({id:crypto.randomUUID(),instructor:teachers.find(x=>x.active)!.id,title:'',summary:'',subject:'',level:'beginner',language:'en',rank:0,
          prices:[],faq:[],outcomes:[],prerequisites:[],sections:[],includes:[],preview:null})
        pick([]);feedback('');schedule('');show(false);mark(true);say('')
      }}>{t('New course','নতুন কোর্স')}</button></div>
    {!visible.length&&<p>{t('No courses found.','কোর্স নেই।')}</p>}
    {visible.slice(0,limit).map(v=><button key={v.id} onClick={()=>load(v)}>{v.title} · {v.state}</button>)}
    {visible.length>limit&&<button onClick={()=>more(limit+12)}>{t('Show more','আরও দেখুন')}</button>}
    {draft&&<><h2>{draft.title||t('Course builder','কোর্স তৈরি')}</h2>
      {current&&<><p>{t('Media product ID','মিডিয়া আইডি')} <code>{draft.id}</code></p>
      <details><summary>{t('Version history','সংস্করণ ইতিহাস')}</summary>{history.map(v=><p key={v.revision}>
        <button onClick={()=>load(v)}>#{v.revision} · {v.state} · {v.title}</button> {v.release||v.written} {v.feedback}</p>)}</details></>}
      <button onClick={()=>show(!preview)}>{preview?t('Edit','সম্পাদনা'):t('Draft preview','খসড়া দেখুন')}</button>
      {preview?<article><p>{draft.summary}</p><p>{draft.outcomes.join(' · ')}</p>
        {draft.preview&&<OwnedPlayer key={draft.preview} id={draft.preview}/>}
        {draft.sections.map((s,i)=><section key={i}><h3>{s.title}</h3>{s.lessons.map(l=><details key={l.id}><summary>{l.title} · {l.minutes} min</summary><p>{l.body}</p>
          {l.video&&<a href={'/media/player/'+l.video}>{t('Open video','ভিডিও খুলুন')}</a>}</details>)}</section>)}
        {draft.includes.map(id=><p key={id}>{offers.find(o=>o.id===id)?.title}</p>)}
        {draft.prices.map((p,i)=><p key={i}>{p.currency} {p.amount}</p>)}</article>:<>
      {field(t('Title','শিরোনাম'),draft.title,(d,v)=>d.title=v)}
      {field(t('Summary','সারাংশ'),draft.summary,(d,v)=>d.summary=v,'long')}
      {field(t('Subject','বিষয়'),draft.subject,(d,v)=>d.subject=v)}
      <label>{t('Language','ভাষা')}<select value={draft.language} onChange={e=>edit(d=>d.language=e.target.value)}><option value="en">English</option><option value="bn">বাংলা</option></select></label>
      <label>{t('Level','স্তর')}<select value={draft.level} onChange={e=>edit(d=>d.level=e.target.value)}>{['beginner','intermediate','advanced'].map(l=><option key={l}>{l}</option>)}</select></label>
      {space.admin&&<><label>{t('Instructor','প্রশিক্ষক')}<select value={draft.instructor} onChange={e=>edit(d=>d.instructor=e.target.value)}>{teachers.map(p=><option key={p.id} disabled={!p.active} value={p.id}>{p.name}</option>)}</select></label>
        {field(t('Display priority','অগ্রাধিকার'),draft.rank,(d,v)=>d.rank=Number(v),'number')}
        {!draft.sections.length&&<details><summary>{t('Build bundle · select at least two courses','বান্ডেল · অন্তত দুটি কোর্স')}</summary>
          {offers.filter(o=>!o.includes.length&&o.id!==draft.id).map(o=><label key={o.id}><input type="checkbox" checked={draft.includes.includes(o.id)} onChange={e=>edit(d=>d.includes=e.target.checked?[...d.includes,o.id]:d.includes.filter(id=>id!==o.id))}/>{o.title}</label>)}</details>}</>}
      {field(t('Outcomes · one per line','ফলাফল · প্রতি লাইনে একটি'),draft.outcomes.join('\n'),(d,v)=>d.outcomes=v?v.split('\n'):[],'long')}
      {field(t('Prerequisites · one per line','পূর্বশর্ত'),draft.prerequisites.join('\n'),(d,v)=>d.prerequisites=v?v.split('\n'):[],'long')}
      {draft.prices.map((p,i)=><div key={i}>{field(t('Currency','মুদ্রা'),p.currency,(d,v)=>d.prices[i].currency=v.toUpperCase())}
        {field(t('One-time price','এককালীন মূল্য'),p.amount,(d,v)=>d.prices[i].amount=Number(v),'number')}{order(i,d=>d.prices)}</div>)}
      <button onClick={()=>edit(d=>d.prices.push({currency:'BDT',amount:0}))}>{t('Add price','মূল্য যোগ করুন')}</button>
      {draft.faq.map((f,i)=><div key={i}>{field(t('Question','প্রশ্ন'),f.question,(d,v)=>d.faq[i].question=v)}
        {field(t('Answer','উত্তর'),f.answer,(d,v)=>d.faq[i].answer=v,'long')}{order(i,d=>d.faq)}</div>)}
      <button onClick={()=>edit(d=>d.faq.push({question:'',answer:''}))}>{t('Add FAQ','প্রশ্ন যোগ করুন')}</button>
      {!draft.includes.length&&<><h2>{t('Curriculum','পাঠ্যক্রম')}</h2>
        <p>{t('Save the first draft to pick media. Paid assets must use this course’s product ID.','মিডিয়া বাছতে খসড়া সংরক্ষণ করুন।')}</p>
        {video('preview',draft.preview,(d,v)=>d.preview=v)}
        {draft.sections.map((s,i)=><fieldset key={i}><legend>{i+1} · {s.title}</legend>{field(t('Section title','অংশের নাম'),s.title,(d,v)=>d.sections[i].title=v)}{order(i,d=>d.sections)}
          {s.lessons.map((l,j)=><details key={l.id}><summary>{j+1} · {l.title||t('New lesson','নতুন পাঠ')}</summary>
            <p>{t('Course · edition · lesson','কোর্স · সংস্করণ · পাঠ')} <code>{draft.id} · {current?.revision} · {l.id}</code></p>
            {field(t('Lesson title','পাঠের নাম'),l.title,(d,v)=>d.sections[i].lessons[j].title=v)}
            {field(t('Minutes','মিনিট'),l.minutes,(d,v)=>d.sections[i].lessons[j].minutes=Number(v),'number')}
            {field(t('Tutorial book ID (optional)','বই আইডি'),l.book??'',(d,v)=>d.sections[i].lessons[j].book=v.trim()||null)}
            {field(t('Lesson text','পাঠ'),l.body,(d,v)=>d.sections[i].lessons[j].body=v,'long')}
            {video('lesson',l.video,(d,v)=>d.sections[i].lessons[j].video=v)}
            {assets.filter(f=>f.kind==='resource').map(f=><label key={f.id}><input type="checkbox" checked={l.resources.includes(f.id)} onChange={e=>edit(d=>d.sections[i].lessons[j].resources=e.target.checked?[...l.resources,f.id]:l.resources.filter(id=>id!==f.id))}/>{f.label}</label>)}
            {order(j,d=>d.sections[i].lessons)}</details>)}
          <button onClick={()=>edit(d=>d.sections[i].lessons.push({id:crypto.randomUUID(),title:'',minutes:1,body:'',video:null,resources:[]}))}>{t('Add lesson','পাঠ যোগ করুন')}</button>
        </fieldset>)}
        <button onClick={()=>edit(d=>d.sections.push({title:'',lessons:[]}))}>{t('Add section','অংশ যোগ করুন')}</button></>}
      </>}
      <div className="academy-bar"><button className="primary" onClick={()=>save('draft')}>{t('Save draft','খসড়া রাখুন')}</button>
        {current&&<button onClick={()=>save('submit')}>{t('Submit for quality review','পর্যালোচনায় পাঠান')}</button>}</div>
      {space.admin&&current&&<>{current.state==='review'&&<>
        <label>{t('Review feedback','মতামত')}<textarea value={note} onChange={e=>feedback(e.target.value)}/></label>
        <label>{t('Release in local time · blank for now','প্রকাশের স্থানীয় সময়')}<input type="datetime-local" value={date} onChange={e=>schedule(e.target.value)}/></label>
        <button disabled={dirty} onClick={()=>save('return')}>{t('Return for edits','ফেরত দিন')}</button>
        <button disabled={dirty} onClick={()=>save('approve')}>{t('Approve release','অনুমোদন')}</button></>}
        <button disabled={dirty||current.state==='archived'} onClick={()=>save('archive')}>{t('Archive','আর্কাইভ')}</button></>}
    </>}
    </fieldset>
  </section>
}
