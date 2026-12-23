'use client'
import {Discussion} from '../community/thread'
import {useEffect,useState} from 'react'
import {Notes} from '../me/reading/notes'
import {Folio} from '../reader/folio'
import {useSettings} from '../store'
import {api,eligibilityHeaders} from '../eligibility/client'
import {Exam} from '../assessments/exam'
import type {Schema} from '../articles/model'
import {ShareWhatsApp} from '../updates/share'
import './tutorial.css'

type Book=Schema['Tutorial']
function useText(){
  const bn=useSettings().language==='bn'
  return (en:string,local:string)=>bn?local:en
}
function Notice({status}:{status:number}){
  const t=useText()
  return <section className="booklet"><h1>{t('Tutorials','টিউটোরিয়াল')}</h1><p role="status">{!status?t('Loading…','লোড হচ্ছে…'):status===404?t('Page unavailable','পাতা পাওয়া যায়নি'):t('Unable to load','লোড হয়নি')}</p>
    {!!status&&<button onClick={()=>location.reload()}>{t('Retry','আবার চেষ্টা')}</button>}</section>
}
export function Shelf({query,initial}:{query:{page:number;q:string};initial?:Schema['BookList']}){
  const t=useText()
  const [list,set]=useState(initial)
  const [status,fail]=useState(0)
  useEffect(()=>{
    if(initial)return
    const ac=new AbortController()
    api.GET('/v1/tutorials',{params:{query},signal:ac.signal}).then(r=>{set(r.data);fail(r.response.status)}).catch(()=>{if(!ac.signal.aborted)fail(503)})
    return ()=>ac.abort()
  },[initial,query])
  const href=(n:number)=>'?q='+encodeURIComponent(query.q)+'&page='+n
  if(!list)return <Notice status={status}/>
  return <section className="booklet">
    <header><small>LogicMaple / {t('Free library','বিনামূল্যের পাঠাগার')}</small><h1>{t('Tutorials','টিউটোরিয়াল')}</h1>
      <form><input type="search" name="q" maxLength={100} defaultValue={query.q} aria-label={t('Title or learning path','শিরোনাম বা শেখার পথ')}/><button>{t('Search','খুঁজুন')}</button></form></header>
    {!list.items.length&&<p>{t('No matching tutorials','কোনো পাঠ পাওয়া যায়নি')}</p>}
    {list.items.map(b=><article key={b.id} lang={b.language}><a href={'?q='+encodeURIComponent(b.path)}>{b.path}</a> / {b.stage}
      <h2><a href={'/tutorials/'+b.id}>{b.title}</a></h2>{b.difficulty} · {b.minutes} {t('min','মিনিট')} · {b.language}</article>)}
    <nav>{query.page>0&&<a href={href(query.page-1)}>{t('Previous','আগের')}</a>}{list.more&&<a href={href(query.page+1)}>{t('Next','পরের')}</a>}</nav>
  </section>
}
export function Reader({id,lesson,initial}:{id:string;lesson?:string;initial?:Book}){
  const [book,set]=useState(initial)
  const [status,fail]=useState(0)
  useEffect(()=>{
    if(initial)return
    const ac=new AbortController()
    api.GET('/v1/tutorials/{id}',{params:{path:{id}},signal:ac.signal}).then(r=>{set(r.data?.book);fail(r.response.status)}).catch(()=>{if(!ac.signal.aborted)fail(503)})
    return ()=>ac.abort()
  },[initial,id])
  return book?<Outline book={book} base={'/tutorials/'+id} lesson={lesson}/>:<Notice status={status}/>
}
export function Outline({book,base,lesson}:{book:Book;base?:string;lesson?:string}){
  const t=useText()
  const id=base?.split('/').pop()
  const [preview,choose]=useState<string>()
  const [term,search]=useState('')
  const [answer,enter]=useState('')
  const [feedback,say]=useState('')
  const [complete,finish]=useState(false)
  const parts=book.parts.filter(p=>p.visible).map(p=>({...p,chapters:p.chapters.filter(c=>c.visible).map(c=>({...c,pages:c.pages.filter(x=>x.visible)}))}))
  const pages=parts.flatMap(p=>p.chapters.flatMap(c=>c.pages))
  const index=pages.findIndex(x=>x.id===(lesson||preview))
  const current=pages[index]
  if(lesson&&!current)return <Notice status={404}/>
  const link=(x:Schema['Lesson'],label=x.title)=>base?<a aria-current={current===x?'page':undefined} href={base+'/'+x.id}>{label}</a>:
    <button type="button" onClick={()=>{choose(x.id);finish(false);enter('');say('')}}>{label}</button>
  const matches=(x:Schema['Lesson'])=>[x.title,x.text,x.example,x.glossary,x.section,x.exercise,x.checkpoint].join(' ').toLowerCase().includes(term.trim().toLowerCase())
  const finishButton=complete?<strong role="status">{t('Tutorial complete','পাঠ শেষ')}</strong>:<button onClick={()=>finish(true)}>{t('Finish tutorial','পাঠ শেষ করুন')}</button>
  return <section className="booklet">
    <header>{base&&<a href="/tutorials">{t('All tutorials','সব টিউটোরিয়াল')}</a>}
      <p>{book.path} / {book.stage} · {book.difficulty} · {book.minutes} {t('min','মিনিট')}</p>
      <h1 lang={book.language}>{book.title}</h1>{t('Prerequisites','পূর্বশর্ত')} · {book.prerequisites}{base&&<><br/><ShareWhatsApp path={base+(current?'/'+current.id:'')} title={current?.title??book.title}/></>}</header>
    <div className="spread"><aside>
      <h2>{t('Contents','সূচিপত্র')}</h2>
      <input type="search" aria-label={t('Search this book','বইতে খুঁজুন')} placeholder={t('Search this book','বইতে খুঁজুন')} value={term} onChange={e=>search(e.target.value)}/>
      {!pages.some(matches)&&<p role="status">{t('No pages found','পাতা পাওয়া যায়নি')}</p>}
      {parts.filter(p=>p.chapters.some(c=>c.pages.some(matches))).map(p=><div key={p.id}><h3>{p.title}</h3>
        {p.chapters.filter(c=>c.pages.some(matches)).map(c=><div key={c.id}><strong>{c.title}</strong>
          <ol>{c.pages.filter(matches).map(x=><li key={x.id}>{link(x)}</li>)}</ol></div>)}</div>)}
    </aside>
    {!current?<article><h2>{t('Learning path','শেখার পথ')}</h2>
      {parts.map(p=>p.chapters.map(c=><p key={c.id}>{c.title} · {c.pages.length} {t('pages','পাতা')}</p>))}
      {pages.length>0&&link(pages[0],t('Start reading →','পড়া শুরু →'))}</article>:
      <article><Folio personal={base?<Notes title={current.title}/>:null} key={current.id} title={current.title} page={index+1} total={pages.length}
        previous={base&&index>0?{allowed:true,href:base+'/'+pages[index-1].id}:undefined}
        next={base&&pages[index+1]?{allowed:true,href:base+'/'+pages[index+1].id}:undefined}
        end={base?(!pages[index+1]&&finishButton):<>{index>0&&link(pages[index-1],t('← Previous','← আগের'))}
          {pages[index+1]?link(pages[index+1],t('Next →','পরবর্তী →')):finishButton}</>}>
        <small>{current.section}</small><h2 lang={book.language}>{current.title}</h2>
        <progress value={index+1} max={pages.length} aria-label={t('Position','অবস্থান')}/>
        <p lang={book.language}>{current.text}</p>
        <h3>{t('Example','উদাহরণ')}</h3><pre>{current.example}</pre>
        <details><summary>{t('Glossary','শব্দকোষ')}</summary><p>{current.glossary}</p></details>
        <h3>{t('Practice','অনুশীলন')}</h3><p>{current.exercise}</p>
        <a download={current.id+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent(current.download)}>{t('Download worksheet','অনুশীলনপত্র ডাউনলোড')}</a>
        <h3>{t('Checkpoint','যাচাই')}</h3>
        <form onSubmit={async e=>{e.preventDefault()
          try{
            if(!id){say(answer.trim().toLowerCase()===current.answer.trim().toLowerCase()?t('Correct','সঠিক'):t('Try again','আবার চেষ্টা করুন'));return}
            const r=await api.POST('/v1/tutorials/{id}/check/{lesson}',{headers:await eligibilityHeaders(),params:{path:{id,lesson:current.id}},body:answer})
            if(!r.response.ok)throw Error()
            say(r.data?t('Correct','সঠিক'):t('Try again','আবার চেষ্টা করুন'))
          }catch{say(t('Unavailable. Retry.','আবার চেষ্টা করুন।'))}
        }}>
          <label>{current.checkpoint}<input required value={answer} onChange={e=>enter(e.target.value)}/></label><button>{t('Check','যাচাই করুন')}</button></form>
        <p role="status">{feedback}</p>
        </Folio>
        {id&&<Discussion kind="tutorial" topic={id}/>}
        {id&&<Exam key={current.id} product={id} edition={0} lesson={current.id}/>}
      </article>}</div></section>
}
