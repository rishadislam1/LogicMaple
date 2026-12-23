'use client'
import {useEffect,useRef,useState} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {useCopy} from './copy'
import {onForget} from '../me/reading/session'
import './exam.css'

const endpoint='/v1/courses/studio/exams'
type Question=Schema['BankQuestion']
const blank=():Question=>({kind:'single',prompt:'',choices:[],key:[],explanation:''})
export function ExamDesk(){
  const t=useCopy()
  const [desk,set]=useState<Schema['ExamDesk']>()
  const [questions,edit]=useState([blank()])
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  const session=useRef<AbortController|null>(null)
  useEffect(()=>{
    const clear=onForget(()=>{session.current?.abort();set(undefined);edit([blank()])})
    return ()=>{clear();session.current?.abort()}
  },[])
  async function run(send?:(signal:AbortSignal,headers:Record<string,string>)=>Promise<{response:Response}>){
    if(busy)return
    if(send&&!confirm(t('Confirm this decision? Published assessments and revocations are permanent.','সিদ্ধান্ত নিশ্চিত করুন। প্রকাশ ও বাতিল স্থায়ী।')))return
    const controller=new AbortController()
    session.current=controller
    const {signal}=controller
    lock(true);say('')
    try{
      if(send&&!(await send(signal,await eligibilityHeaders())).response.ok)throw Error()
      const r=await api.GET(endpoint,{signal,cache:'no-store'})
      if(!r.data)throw Error()
      if(!signal.aborted){set(r.data);say(send?t('Saved','সংরক্ষিত'):'')}
    }catch{if(!signal.aborted)say(t('Check permissions, edition and entries. Retry.','অনুমতি ও তথ্য যাচাই করুন।'))}
    finally{lock(false)}
  }
  return <section className="exam-panel">
    <button disabled={busy} onClick={()=>run()}>{t('Assessments and certificates','মূল্যায়ন ও সনদ')}</button>
    <p role="status">{busy?t('Loading…','লোড হচ্ছে…'):message}</p>
    {desk&&<>
      <h2>{t('Question bank','প্রশ্ন ব্যাংক')}</h2>
      <p>{t('Use an approved edition before learning starts. Use edition 0 for a published tutorial page.','শুরুর আগে অনুমোদিত সংস্করণ ব্যবহার করুন। টিউটোরিয়ালে ০ দিন।')}</p>
      {desk.banks.map(({target,bank})=><details key={JSON.stringify(target)}><summary>{target.product} · #{target.edition} · {target.lesson}</summary>
        {bank.questions.map((q,i)=><p key={i}>{q.prompt} <button onClick={()=>edit([...questions,q])}>{t('Reuse','আবার ব্যবহার')}</button></p>)}</details>)}
      <form onSubmit={e=>{
        e.preventDefault()
        const data=new FormData(e.currentTarget)
        const field=(name:string)=>String(data.get(name)).trim()
        void run((signal,headers)=>api.POST(endpoint,{signal,headers,body:{
          target:{product:field('product'),edition:Number(field('edition')),lesson:field('lesson')},
          bank:{draw:Number(field('draw')),limit:Number(field('limit')),pass:Number(field('pass')),minutes:Number(field('minutes')),rubric:field('rubric'),
            questions:questions.map(q=>({...q,choices:q.kind==='short'?[]:q.choices.map(x=>x.trim()).filter(Boolean),key:q.key.map(x=>x.trim()).filter(Boolean)}))}}}))
      }}>
        <fieldset disabled={busy}><legend>{t('New assessment','নতুন মূল্যায়ন')}</legend>
          <label>{t('Course or tutorial UUID','কোর্স বা বই আইডি')}<input name="product" required/></label>
          <label>{t('Lesson or page UUID','পাঠ বা পাতা আইডি')}<input name="lesson" required/></label>
          {([['edition',t('Edition','সংস্করণ'),desk.admin?0:1,999999,1],['draw',t('Random questions','প্রশ্ন সংখ্যা'),1,questions.length,1],
            ['limit',t('Attempt limit','চেষ্টা সীমা'),1,10,2],['minutes',t('Minutes','মিনিট'),1,180,20],['pass',t('Pass %','পাস %'),1,100,70]] as const)
            .map(([name,label,min,max,value])=><label key={name}>{label}<input type="number" name={name} required min={min} max={max} defaultValue={value}/></label>)}
          <label>{t('Optional assignment and pass criteria','ঐচ্ছিক কাজ ও মানদণ্ড')}<textarea name="rubric" maxLength={2000}/></label>
          {questions.map((q,i)=>{
            const patch=(v:Partial<Question>)=>edit(questions.map((x,j)=>i===j?{...x,...v}:x))
            return <fieldset key={i}><legend>#{i+1}</legend>
              <label>{t('Type','ধরন')}<select value={q.kind} onChange={e=>patch({kind:e.target.value})}>
                <option value="single">{t('One choice','একটি')}</option><option value="multi">{t('Multiple answers','একাধিক')}</option><option value="short">{t('Short response','সংক্ষিপ্ত উত্তর')}</option></select></label>
              <label>{t('Question','প্রশ্ন')}<input required value={q.prompt} onChange={e=>patch({prompt:e.target.value})}/></label>
              {q.kind!=='short'&&<label>{t('Choices, one per line','প্রতি লাইনে একটি বিকল্প')}<textarea required value={q.choices.join('\n')} onChange={e=>patch({choices:e.target.value.split('\n')})}/></label>}
              <label>{t('Correct answers, one per line','প্রতি লাইনে একটি সঠিক উত্তর')}<textarea required value={q.key.join('\n')} onChange={e=>patch({key:e.target.value.split('\n')})}/></label>
              <label>{t('Explanation','ব্যাখ্যা')}<textarea required value={q.explanation} onChange={e=>patch({explanation:e.target.value})}/></label>
              {questions.length>1&&<button type="button" onClick={()=>edit(questions.filter((_,j)=>i!==j))}>{t('Remove','সরান')}</button>}
            </fieldset>
          })}
          <button type="button" onClick={()=>edit([...questions,blank()])}>{t('Add question','প্রশ্ন যোগ')}</button>
          <button>{t('Publish assessment','মূল্যায়ন প্রকাশ')}</button>
        </fieldset>
      </form>
      <h2>{t('Assignments awaiting review','পর্যালোচনা')}</h2>
      {!desk.reviews.length&&<p>{t('Nothing pending','কিছু নেই')}</p>}
      {desk.reviews.map(r=><form key={JSON.stringify([r.target,r.member,r.number])} onSubmit={e=>{
        e.preventDefault()
        const feedback=String(new FormData(e.currentTarget).get('feedback'))
        const accept=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='pass'
        void run((signal,headers)=>api.POST('/v1/courses/studio/mark',{signal,headers,body:{target:r.target,member:r.member,number:r.number,accept,feedback}}))
      }}><p>{r.rubric}</p><blockquote>{r.assignment}</blockquote>
        <label>{t('Feedback','মতামত')}<textarea required name="feedback"/></label>
        <button value="pass">{t('Accept','গ্রহণ')}</button><button value="fail">{t('Return','ফেরত')}</button></form>)}
      {desk.admin&&<><h2>{t('Course certificates','কোর্স সনদ')}</h2>
        {!desk.candidates.length&&<p>{t('No completions','কোনো সমাপ্তি নেই')}</p>}
        {desk.candidates.map(c=><p key={c.member+c.product+c.edition}>{c.title} · #{c.edition} · {c.member} {c.certificate?.revoked?t('Revoked','বাতিল'):
          <button disabled={busy} onClick={()=>run((signal,headers)=>api.POST('/v1/courses/certificates',{signal,headers,body:{
            member:c.member,product:c.product,edition:c.edition,action:c.certificate?'revoke':'issue'}}))}>{c.certificate?t('Revoke','বাতিল'):t('Issue','প্রদান')}</button>}</p>)}</>}
    </>}
  </section>
}
