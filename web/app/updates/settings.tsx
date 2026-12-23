'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {useSettings} from '../store'
import {api,eligibilityHeaders} from '../eligibility/client'
import {onForget} from '../me/reading/session'
import type {Schema} from '../articles/model'
import {deliveryStates,required,topics} from './copy'
import './updates.css'

const path='/v1/notifications/preferences'
const localZone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{return 'UTC'}}
const zones=()=>{try{return Intl.supportedValuesOf('timeZone')}catch{return []}}
export function NotificationSettings(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [data,set]=useState<Schema['ContactSettings']>()
  const [history,log]=useState<Schema['MailRecordPage']>()
  const [status,code]=useState(0)
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  const [version,reload]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    const clear=onForget(()=>{controller.abort();set(undefined);log(undefined);code(401)})
    api.GET(path,{signal,cache:'no-store'}).then(r=>{if(!signal.aborted){set(r.data);code(r.response.status)}}).catch(()=>{if(!signal.aborted)code(503)})
    api.GET('/v1/notifications/deliveries',{signal,cache:'no-store'}).then(r=>{if(!signal.aborted)log(r.data)}).catch(()=>{})
    return ()=>{controller.abort();clear()}
  },[version])
  async function run(work:(headers:{'X-CSRF':string})=>Promise<{data?:Schema['ContactSettings'];response:Response}>,done:string){
    lock(true);say('')
    try{
      const r=await work(await eligibilityHeaders())
      if(r.data){set(r.data);say(done)}
      else if(r.response.status===401){set(undefined);code(401)}
      else say(r.response.status===409?t('These settings changed on another device. Reload, then save again.','অন্য ডিভাইসে সেটিংস বদলেছে। আবার লোড করে সংরক্ষণ করুন।'):
        r.response.status===400?t('Check the time zone and quiet hours.','টাইম জোন ও নীরব সময় যাচাই করুন।'):t('Could not save. Try again.','সংরক্ষণ হয়নি। আবার চেষ্টা করুন।'))
    }catch{say(t('Could not save. Try again.','সংরক্ষণ হয়নি। আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(!data)return
    const form=new FormData(e.currentTarget)
    const text=(name:string)=>String(form.get(name)??'').trim()
    const time=(name:string)=>form.has('quiet')&&text(name)?text(name).slice(0,5)+':00':null
    if(form.has('quiet')&&(!time('from')||!time('to')||time('from')===time('to'))){say(t('Set different start and end times for quiet hours.','নীরব সময়ের শুরু ও শেষ আলাদা দিন।'));return}
    void run(headers=>api.PUT(path,{headers,body:{revision:data.revision,choices:{
      language:text('language'),zone:text('zone'),quietFrom:time('from'),quietTo:time('to'),cadence:text('cadence'),digestHour:Number(text('hour')),
      inboxOff:Object.keys(topics).filter(k=>!required.includes(k)&&!form.has('inbox-'+k)),email:Object.keys(topics).filter(k=>form.has('email-'+k)),
    }}}),t('Notification settings saved.','বিজ্ঞপ্তি সেটিংস সংরক্ষিত হয়েছে।'))
  }
  const c=data?.choices
  const first=Number(data?.revision)===0
  const when=(value:string)=>new Date(value).toLocaleString(bn?'bn':'en',{dateStyle:'medium',timeStyle:'short'})
  return <section className="updates">
    <title>{t('Notification settings','বিজ্ঞপ্তি সেটিংস')+' | LogicMaple'}</title>
    <h1>{t('Notification settings','বিজ্ঞপ্তি সেটিংস')}</h1>
    <nav aria-label={t('Account','অ্যাকাউন্ট')}><a href="/me/inbox">{t('Inbox','ইনবক্স')}</a><a href="/me/settings">{t('Account settings','অ্যাকাউন্ট সেটিংস')}</a></nav>
    {status===401?<p role="alert">{t('Sign in to change notifications.','বিজ্ঞপ্তি বদলাতে সাইন ইন করুন।')} <a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a></p>:
    !status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:!data||!c?<p role="alert">{t('Settings could not be loaded.','সেটিংস লোড করা যায়নি।')} <button onClick={()=>{code(0);reload(n=>n+1)}}>{t('Try again','আবার চেষ্টা করুন')}</button></p>:<>
      {data.suppressed&&<div className="notice"><p>{data.suppressed==='complaint'?t('Email is paused because a message was marked as spam.','একটি বার্তা স্প্যাম চিহ্নিত হওয়ায় ইমেইল বন্ধ আছে।'):
        t('Email is paused because your mailbox rejected a message.','আপনার মেইলবক্স বার্তা ফেরত দেওয়ায় ইমেইল বন্ধ আছে।')}</p>
        <button disabled={busy} onClick={()=>run(headers=>api.POST('/v1/notifications/resume',{headers}),t('Email delivery resumed.','ইমেইল আবার চালু হয়েছে।'))}>{t('Resume email','ইমেইল আবার চালু করুন')}</button></div>}
      {!data.emailAvailable&&<p className="notice">{t('Email delivery is not active here yet. Your choices are saved and the inbox works now.','এখানে ইমেইল এখনও চালু নয়। আপনার পছন্দ সংরক্ষিত থাকবে এবং ইনবক্স এখনই কাজ করে।')}</p>}
      <form key={String(data.revision)} onSubmit={save}>
        <fieldset><legend>{t('What to send','কী পাঠাব')}</legend>
          <p>{t('Email stays off until you choose it. Security and payment records always reach your inbox.','আপনি বেছে না নিলে ইমেইল বন্ধ থাকে। নিরাপত্তা ও পেমেন্টের তথ্য সবসময় ইনবক্সে আসে।')}</p>
          {Object.entries(topics).map(([k,v])=>{
            const name=v[bn?1:0]
            return <div className="topic" key={k} role="group" aria-label={name}><strong>{name}</strong>
              <label><input type="checkbox" name={'inbox-'+k} defaultChecked={!c.inboxOff.includes(k)} disabled={required.includes(k)}/>{t('Inbox','ইনবক্স')}</label>
              <label><input type="checkbox" name={'email-'+k} defaultChecked={c.email.includes(k)}/>{t('Email','ইমেইল')}</label></div>})}
        </fieldset>
        <fieldset><legend>{t('When to email','কখন ইমেইল')}</legend><div className="fields">
          <label>{t('Frequency','কত ঘন ঘন')}<select name="cadence" defaultValue={c.cadence}><option value="instant">{t('As it happens','সঙ্গে সঙ্গে')}</option>
            <option value="daily">{t('Daily digest','দৈনিক সারাংশ')}</option><option value="weekly">{t('Weekly digest on Monday','সোমবার সাপ্তাহিক সারাংশ')}</option></select></label>
          <label>{t('Digest time','সারাংশের সময়')}<select name="hour" defaultValue={String(c.digestHour)}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}:00</option>)}</select></label>
          <label>{t('Time zone','টাইম জোন')}<input name="zone" list="zones" required maxLength={100} defaultValue={first?localZone():c.zone}/></label><datalist id="zones">{zones().map(z=><option key={z}>{z}</option>)}</datalist>
          <label>{t('Email language','ইমেইলের ভাষা')}<select name="language" defaultValue={first?(bn?'bn':'en'):c.language}><option value="en">English</option><option value="bn">বাংলা</option></select></label>
        </div><p>{t('Deadline alarms do not wait for a digest.','সময়সীমার সতর্কতা সারাংশের জন্য অপেক্ষা করে না।')}</p></fieldset>
        <fieldset><legend>{t('Quiet hours','নীরব সময়')}</legend>
          <label className="row"><input type="checkbox" name="quiet" defaultChecked={!!c.quietFrom}/>{t('Hold all email during these hours','এই সময়ে সব ইমেইল আটকে রাখুন')}</label>
          <div className="fields"><label>{t('From','শুরু')}<input type="time" name="from" defaultValue={(c.quietFrom??'22:00').slice(0,5)}/></label>
            <label>{t('Until','শেষ')}<input type="time" name="to" defaultValue={(c.quietTo??'07:00').slice(0,5)}/></label></div></fieldset>
        <button disabled={busy}>{t('Save notification settings','বিজ্ঞপ্তি সেটিংস সংরক্ষণ')}</button>
      </form>
      <h2>{t('Recent email','সাম্প্রতিক ইমেইল')}</h2>
      {!history?.items.length?<p>{t('No email has been scheduled.','কোনো ইমেইল নির্ধারিত হয়নি।')}</p>:<ul className="list">{history.items.map(m=><li key={m.id}>
        <strong>{deliveryStates[m.state]?.[bn?1:0]??m.state}</strong> · {Number(m.notices).toLocaleString(bn?'bn':'en')} {t('updates','আপডেট')}<br/><time dateTime={m.finished??m.created}>{when(m.finished??m.created)}</time></li>)}</ul>}
    </>}
    <p role="status">{busy?t('Saving…','সংরক্ষণ চলছে…'):message}</p>
  </section>
}
