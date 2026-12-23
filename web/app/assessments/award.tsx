'use client'
import Image from 'next/image'
import {useEffect,useState} from 'react'
import dimensional from '../../../src/assets/images/LogicMaple-3D.png'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {useCopy} from './copy'
import './exam.css'
import {onForget} from '../me/reading/session'

export function Award({product,edition}:{product:string;edition:string|number}){
  const t=useCopy()
  const [award,set]=useState<Schema['CertificateView']>()
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  const [forgotten,forget]=useState(false)
  useEffect(()=>onForget(()=>{forget(true);set(undefined)}),[])
  async function request(action:string){
    lock(true)
    try{
      const r=await api.POST('/v1/courses/certificates',{headers:await eligibilityHeaders(),body:{
        product,edition,action,member:'00000000-0000-0000-0000-000000000000'}})
      set(r.data)
      say(r.data?'':r.response.status===404?t('Awaiting issue by an administrator.','প্রশাসকের অনুমোদনের অপেক্ষায়।'):t('Unavailable. Try again.','আবার চেষ্টা করুন।'))
    }catch{say(t('Offline. Try again.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  if(forgotten)return null
  if(!award)return <div><button disabled={busy} onClick={()=>request('read')}>{t('View certificate','সনদ দেখুন')}</button><p role="status">{message}</p></div>
  const url=location.origin+'/certificates/verify/'+award.token
  return <div><section className="completion-paper">
    <Image src={dimensional} unoptimized alt="LogicMaple — Intelligent and sustainable growth"/>
    <h2>{t('Certificate of completion','সমাপ্তির সনদ')}</h2>
    <p>{t('The enrolled learner completed','শিক্ষার্থী সম্পন্ন করেছেন')}</p>
    <h3>{award.title}</h3>
    <p>{t('Edition','সংস্করণ')} {edition} · {award.issued.slice(0,10)}</p>
    <p>{t('Records course completion only. No academic credit or accreditation is awarded.','শুধু কোর্স সমাপ্তির রেকর্ড। একাডেমিক ক্রেডিট বা স্বীকৃতি প্রদান করে না।')}</p>
    {award.revoked?<strong>{t('Revoked','বাতিল')}</strong>:award.shared?<a href={url}>{url}</a>:<p>{t('Private','ব্যক্তিগত')}</p>}
  </section>
    {!award.revoked&&<button disabled={busy} onClick={()=>request(award.shared?'hide':'share')}>{award.shared?t('Make private','গোপন রাখুন'):t('Share course title and date by link','লিংকে শিরোনাম ও তারিখ শেয়ার করুন')}</button>}
    <button onClick={()=>window.print()}>{t('Print certificate','সনদ প্রিন্ট করুন')}</button></div>
}

export function Verify({token}:{token:string}){
  const t=useCopy()
  const [result,set]=useState<Schema['Verification']>()
  const [error,fail]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    api.GET('/v1/courses/verify/{token}',{params:{path:{token}},cache:'no-store',signal:controller.signal})
      .then(r=>{if(r.data)set(r.data);else fail(true)}).catch(()=>{if(!controller.signal.aborted)fail(true)})
    return ()=>controller.abort()
  },[token])
  return <section className="academy"><div className="completion-paper">
    <Image src={dimensional} unoptimized alt="LogicMaple — Intelligent and sustainable growth"/>
    <h1>{t('Verify completion','সমাপ্তি যাচাই')}</h1>
    <p role="status">{error?t('Unavailable','অনুপলব্ধ'):!result?t('Checking…','যাচাই চলছে…'):result.status==='valid'?
      t('Valid','বৈধ'):result.status==='revoked'?t('Revoked','বাতিল'):t('Unknown or private','অজানা বা ব্যক্তিগত')}</p>
    {result?.status==='valid'&&<><h2>{result.title}</h2><p>{result.issued?.slice(0,10)} · {t('Course completion only. No academic credit.','শুধু কোর্স সমাপ্তি। একাডেমিক ক্রেডিট নেই।')}</p></>}
    {error&&<button onClick={()=>location.reload()}>{t('Retry','আবার চেষ্টা')}</button>}
  </div></section>
}
