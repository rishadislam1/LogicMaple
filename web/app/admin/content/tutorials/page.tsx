'use client'
import {useEffect,useState,type ReactNode} from 'react'
import {Brand} from '../../../brand'
import {useSettings} from '../../../store'
import {api,eligibilityHeaders} from '../../../eligibility/client'
import {Outline} from '../../../tutorials/reader'
import type {Schema} from '../../../articles/model'
import '../../../tutorials/tutorial.css'

const cms='/v1/tutorials/cms'
type Book=Schema['Tutorial']
const blank=():Book=>({title:'',parts:[],minutes:15,language:'en',path:'',stage:1,prerequisites:'',difficulty:'beginner'})
const node=()=>({title:'',visible:true,id:String(crypto.randomUUID())})
const fields={
  section:['Section','বিভাগ'],text:['Lesson','পাঠ'],example:['Example','উদাহরণ'],glossary:['Glossary','শব্দকোষ'],
  exercise:['Exercise','অনুশীলন'],download:['Worksheet text','অনুশীলনপত্র'],checkpoint:['Checkpoint','প্রশ্ন'],answer:['Answer','উত্তর']
}
export default function Page(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [query,find]=useState({page:0,q:''})
  const [list,show]=useState<Schema['BookList']>()
  const [head,select]=useState<Schema['BookEdition']>()
  const [book,change]=useState(blank)
  const [status,set]=useState(0)
  const [dirty,mark]=useState(false)
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const [preview,view]=useState(false)
  useEffect(()=>{
    const ac=new AbortController()
    api.GET(cms,{params:{query},signal:ac.signal}).then(r=>{if(!ac.signal.aborted){show(r.data);set(r.response.status)}})
      .catch(()=>{if(!ac.signal.aborted)set(503)})
    return ()=>ac.abort()
  },[query])
  function update(fn:(draft:Book)=>void){
    const next=structuredClone(book)
    fn(next);change(next);mark(true);say('')
  }
  function replace(row?:Schema['BookEdition']){
    select(row);change(row?.book??blank());mark(false);view(false);say('')
  }
  async function open(id?:string){
    if(dirty&&!confirm(t('Discard unsaved edits?','পরিবর্তন বাতিল করবেন?')))return
    if(!id){replace();return}
    lock(true)
    try{
      const r=await api.GET('/v1/tutorials/cms/{id}',{params:{path:{id}}})
      if(r.data)replace(r.data)
      else say(t('Cannot open this book','বইটি খোলা যায়নি'))
    }catch{say(t('Retry opening','আবার খুলুন'))}finally{lock(false)}
  }
  async function save(action:string){
    if(action==='archive'&&!confirm(t('Remove from public reading?','প্রকাশ প্রত্যাহার করবেন?')))return
    lock(true)
    try{
      const r=await api.POST(cms,{headers:await eligibilityHeaders(),body:{id:head?.id??null,expected:head?.revision??0,book,action}})
      if(r.data){replace(r.data);find({...query});say(t('Saved','সংরক্ষিত')+' · '+r.data.revision)}
      else say(r.response.status===409?t('Conflict. Copy edits before reopening.','দ্বন্দ্ব। আবার খোলার আগে লেখা কপি করুন।'):
        r.response.status===400?t('Check the title, path, time and all visible fields. Include a visible page per chapter.','শিরোনাম, পথ, সময় ও দৃশ্যমান ঘর পূরণ করুন। প্রতি অধ্যায়ে পাতা রাখুন।'):
        t('Save failed. Check access and retry.','সংরক্ষণ ব্যর্থ। অনুমতি যাচাই করুন।'))
    }catch{say(t('Save failed. Retry.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function rows<T extends ReturnType<typeof node>>(label:string,get:(b:Book)=>T[],create:()=>T,inside:(x:T,i:number)=>ReactNode){
    return <div>{get(book).map((x,i)=>{
      const edit=(fn:(item:T)=>void)=>update(b=>fn(get(b)[i]))
      function move(from:number,to:number){
        if(from<0||to<0||to>=get(book).length||from===to)return
        update(b=>{const items=get(b);items.splice(to,0,items.splice(from,1)[0])})
      }
      return <details key={x.id} className="branch">
        <summary draggable onDragStart={e=>e.dataTransfer.setData('text/plain',x.id)} onDragOver={e=>e.preventDefault()}
          onDrop={e=>{e.preventDefault();move(get(book).findIndex(y=>y.id===e.dataTransfer.getData('text/plain')),i)}}>
          {label} {i+1} · {x.title} {!x.visible&&t('(hidden)','(গোপন)')}</summary>
        <div className="tools"><button disabled={!i} onClick={()=>move(i,i-1)}>↑ {t('Up','উপরে')}</button>
          <button disabled={i===get(book).length-1} onClick={()=>move(i,i+1)}>↓ {t('Down','নিচে')}</button>
          <label><input type="checkbox" checked={x.visible} onChange={e=>edit(v=>v.visible=e.target.checked)}/>{t('Visible','দৃশ্যমান')}</label>
          <button onClick={()=>{if(confirm(t('Remove this item and its children?','সবসহ মুছবেন?')))update(b=>get(b).splice(i,1))}}>{t('Remove','মুছুন')}</button></div>
        <label>{label}<input maxLength={160} value={x.title} onChange={e=>edit(v=>v.title=e.target.value)}/></label>
        {inside(x,i)}
      </details>
    })}<button onClick={()=>update(b=>get(b).push(create()))}>+ {label}</button></div>
  }
  return <main className="booklet"><title>Tutorial editor | LogicMaple</title><Brand/>
    <h1>{t('Tutorial editor','পাঠ সম্পাদনা')}</h1>
    {!list||status!==200?<p role="status">{!status?t('Loading…','লোড হচ্ছে…'):[401,403].includes(status)?t('Access denied','অনুমতি নেই'):t('Unavailable','পাওয়া যায়নি')}
      <button onClick={()=>find({...query})}>{t('Retry','আবার চেষ্টা')}</button></p>:
    <fieldset disabled={busy}><legend>{t('Library','পাঠাগার')}</legend>
      <form onSubmit={e=>{e.preventDefault();find({q:String(new FormData(e.currentTarget).get('q')),page:0})}}>
        <input aria-label={t('Search','খুঁজুন')} name="q" maxLength={100}/><button>{t('Search','খুঁজুন')}</button></form>
      <div className="tools">{!list.items.length&&t('No results','ফল নেই')}
        {list.items.map(x=><button key={x.id} onClick={()=>open(x.id)}>{x.title}</button>)}
        {!!query.page&&<button onClick={()=>find({...query,page:query.page-1})}>← {t('Previous','আগের')}</button>}
        {list.more&&<button onClick={()=>find({...query,page:query.page+1})}>{t('Next','পরের')} →</button>}
        <button onClick={()=>open()}>+ {t('New book','নতুন বই')}</button></div>
      <h2>{book.title||t('New book','নতুন বই')}{dirty?' *':''}</h2>
      <div className="tools"><button onClick={()=>view(!preview)}>{preview?t('Edit','সম্পাদনা'):t('Preview','পূর্বরূপ')}</button>
        <button onClick={()=>save('save')}>{t('Save draft','খসড়া রাখুন')}</button>
        {list.canPublish&&<><button onClick={()=>save('publish')}>{t('Publish','প্রকাশ')}</button>
          {head&&<button onClick={()=>save('archive')}>{t('Archive','প্রত্যাহার')}</button>}</>}</div>
      <p role="status">{message}</p>
      {preview?<Outline book={book}/>:<>
        {(['title','path','prerequisites'] as const).map((key,i)=><label key={key}>{bn?['শিরোনাম','শেখার পথ','পূর্বশর্ত'][i]:['Title','Learning path','Prerequisites'][i]}
          <input value={book[key]} maxLength={i===2?500:160} onChange={e=>update(b=>b[key]=e.target.value)}/></label>)}
        <div className="tools">{(['minutes','stage'] as const).map(k=><label key={k}>{k==='minutes'?t('Minutes','মিনিট'):t('Stage','ধাপ')}
          <input type="number" min={1} value={book[k]} onChange={e=>update(b=>b[k]=e.target.value)}/></label>)}
          <label>{t('Difficulty','স্তর')}<select value={book.difficulty} onChange={e=>update(b=>b.difficulty=e.target.value)}>
            {['beginner','intermediate','advanced'].map((d,i)=><option value={d} key={d}>{bn?['প্রাথমিক','মধ্যম','উচ্চ'][i]:d}</option>)}</select></label>
          <label>{t('Language','ভাষা')}<select value={book.language} onChange={e=>update(b=>b.language=e.target.value)}><option>en</option><option>bn</option></select></label></div>
        <h2>{t('Outline','কাঠামো')}</h2><p>{t('Drag headings among siblings or open one to move it with buttons.','শিরোনাম টেনে সাজান বা খুলে বোতাম ব্যবহার করুন।')}</p>
        {rows(t('Part','পর্ব'),b=>b.parts,()=>({...node(),chapters:[]}),(_,i)=>
          rows(t('Chapter','অধ্যায়'),b=>b.parts[i].chapters,()=>({...node(),pages:[]}),(c,j)=><>
            <button onClick={()=>update(b=>b.parts[i].chapters.splice(j+1,0,{...c,id:crypto.randomUUID(),title:c.title.slice(0,148)+t(' copy',' কপি'),visible:false,
              pages:c.pages.map(p=>({...p,id:crypto.randomUUID()}))}))}>{t('Duplicate chapter','অধ্যায় নকল')}</button>
            {rows(t('Page','পাতা'),b=>b.parts[i].chapters[j].pages,()=>({...node(),section:'',text:'',example:'',glossary:'',exercise:'',checkpoint:'',answer:'',download:''}),
              (p,k)=>(Object.keys(fields) as (keyof typeof fields)[]).map(key=><label key={key}>{fields[key][bn?1:0]}
                <textarea value={p[key]} onChange={e=>update(b=>b.parts[i].chapters[j].pages[k][key]=e.target.value)}/></label>))}
          </>))}
      </>}
    </fieldset>}</main>
}
