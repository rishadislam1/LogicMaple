'use client'
import {useEffect,useRef,useState} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import {useCopy} from './copy'
import type {Schema} from '../articles/model'
import {onForget} from '../me/reading/session'
import './exam.css'

type Target=Schema['ExamTarget']
type View=Schema['ExamView']
export function Exam({product,edition,lesson}:Target){
  const t=useCopy()
  const [view,set]=useState<View>()
  const [error,status]=useState(0)
  const [dirty,change]=useState(false)
  const [busy,lock]=useState(false)
  const session=useRef<AbortSignal|null>(null)
  const form=useRef<HTMLFormElement>(null)
  useEffect(()=>{
    const controller=new AbortController()
    const signal=controller.signal
    session.current=signal
    const clear=onForget(()=>{controller.abort();set(undefined);status(401)})
    api.GET('/v1/courses/exams/{product}/{edition}/{lesson}',{params:{path:{product,edition:Number(edition),lesson}},signal,cache:'no-store'})
      .then(r=>{if(!signal.aborted){set(r.data);status(r.response.status)}})
      .catch(()=>{if(!signal.aborted)status(503)})
    return ()=>{clear();controller.abort()}
  },[product,edition,lesson])
  useEffect(()=>{
    if(!dirty||busy)return
    const timer=setTimeout(()=>form.current?.requestSubmit(),900)
    return ()=>clearTimeout(timer)
  },[dirty,busy,view])
  if(!view)return error===404?null:error===401?<a href="/auth/sign-in">{t('Sign in for graded practice','অনুশীলনে সাইন ইন করুন')}</a>:
    <p role="status">{error?t('Assessment unavailable. Reload to retry.','আবার লোড করুন।'):t('Checking for assessments…','যাচাই চলছে…')}</p>
  const v=view
  const active=v.state==='active'
  async function send(action:string){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    lock(true);change(false)
    try{
      const r=await api.POST('/v1/courses/exams',{signal,headers:await eligibilityHeaders(),body:{
        action,target:{product,edition,lesson},number:v.number,revision:v.revision,answers:v.answers,assignment:v.assignment}})
      if(!signal.aborted){
        if(r.data)set(r.data)
        status(r.response.status)
      }
    }catch{if(!signal.aborted)status(503)}
    finally{lock(false)}
  }
  const states:Record<string,string>={ready:t('Ready','প্রস্তুত'),active:t('In progress','চলছে'),expired:t('Expired','মেয়াদ শেষ'),
    passed:t('Passed','উত্তীর্ণ'),failed:t('Try again','আবার চেষ্টা করুন'),review:t('Awaiting instructor review','পর্যালোচনা চলছে')}
  return <section className="exam-panel"><h3>{t('Assessment','মূল্যায়ন')}</h3>
    <p>{t('Pass','পাস')} {v.pass}% · {v.minutes} {t('minutes','মিনিট')} · {t('Attempt','চেষ্টা')} {v.number}/{v.limit}</p>
    <p><strong>{states[v.state]}</strong> {v.score!=null&&v.score+'%'} {v.feedback}</p>
    {active&&v.until&&<p>{t('Submit before','জমা দিন')} {new Date(v.until).toLocaleString()}</p>}
    {!!v.questions.length&&<form ref={form} onSubmit={e=>{e.preventDefault();void send('save')}}>
      <fieldset disabled={!active||busy}><legend>{t('Responses','উত্তর')}</legend>
        {v.questions.map((q,i)=>{
          const replace=(value:string[])=>{set({...v,answers:v.answers.map((x,j)=>i===j?value:x)});change(true)}
          return <fieldset key={i}><legend>{i+1}. {q.prompt}</legend>
            {q.kind==='short'?<input aria-label={q.prompt} maxLength={1000} value={v.answers[i][0]??''} onChange={e=>replace([e.target.value])}/>:
              q.choices.map(c=><label key={c}><input type={q.kind==='multi'?'checkbox':'radio'} name={'item'+i}
                checked={v.answers[i].includes(c)} onChange={e=>replace(q.kind==='single'?[c]:e.target.checked?[...v.answers[i],c]:v.answers[i].filter(x=>x!==c))}/>{c}</label>)}
            {q.explanation&&<p>{q.explanation}</p>}</fieldset>
        })}
        {v.rubric&&<label>{t('Assignment rubric','অ্যাসাইনমেন্টের মানদণ্ড')} · {v.rubric}
          <textarea rows={5} maxLength={8000} value={v.assignment} onChange={e=>{set({...v,assignment:e.target.value});change(true)}}/></label>}
      </fieldset>
      {active&&<button disabled={busy} type="button" onClick={()=>send('submit')}>{t('Submit for grading','জমা দিন')}</button>}
    </form>}
    <p role="status">{error>=400?t('Check answers or reload for the latest attempt.','উত্তর যাচাই করুন বা আবার লোড করুন।'):
      active?(busy||dirty?t('Saving…','সংরক্ষণ চলছে…'):t('Saved','সংরক্ষিত')):''}</p>
    {error>=400&&<button onClick={()=>location.reload()}>{t('Reload','আবার লোড করুন')}</button>}
    {['failed','expired','ready'].includes(v.state)&&(Number(v.number)<Number(v.limit)?
      <button disabled={busy} onClick={()=>send('start')}>{t('Start attempt','শুরু করুন')}</button>:<p>{t('No attempts remaining','চেষ্টা শেষ')}</p>)}
  </section>
}
