import {useState} from 'react'
import { api, eligibilityHeaders } from '../eligibility/client'
import type { components } from '../api/schema'

type Schema=components['schemas']
type T=(en:string,bn:string)=>string
export function Editor({item,t,done}:{item?:Schema['CalendarItem'],t:T,done:()=>void}){
  const [message,say]=useState('')
  const [busy,set]=useState(false)
  const d=item?.details
  const field=(name:keyof Schema['CalendarRound'],label:string,type='text',required=true)=>
    <label>{label}<input name={name} type={type} required={required} defaultValue={d?.[name]??''}
      readOnly={!!item&&(name==='cycle'||name==='country')} maxLength={name==='country'?2:500}/></label>
  return <form className="round-editor" onSubmit={async e=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const val=(key:string)=>String(form.get(key)??'').trim()
    const details={title:val('title'),country:val('country').toUpperCase(),cycle:Number(val('cycle')),round:val('round'),
      opens:val('opens')||null,closes:val('closes')||null,hour:val('hour')?val('hour')+':00':null,
      offsetMinutes:val('offsetMinutes')?Number(val('offsetMinutes')):null,zone:val('zone'),status:val('status'),
      wording:val('wording'),checkedOn:val('checkedOn'),source:val('source'),action:val('action'),
      excerpt:val('excerpt')||null,licence:val('licence')||null}
    if(!confirm([details.title,details.round,details.status,details.closes,details.hour,details.zone,details.action,
      t('Publish this revision?','এই সংস্করণ প্রকাশ করবেন?')].filter(Boolean).join('\n')))return
    set(true)
    try{
      const {response}=await api.POST('/v1/admissions/admin/deadlines',{headers:await eligibilityHeaders(),
        body:{id:item?.id??null,sequence:item?.sequence??0,details}})
      if(response.ok)done()
      else say(response.status===409?t('Revision changed. Reload.','সংস্করণ বদলেছে। আবার লোড করুন।'):
        t('Check access, cycle, dates, zone and source rights.','অনুমতি, বছর, তারিখ, সময় অঞ্চল ও উৎস যাচাই করুন।'))
    }catch{say(t('Unable to save. Retry.','সংরক্ষণ ব্যর্থ। আবার চেষ্টা করুন।'))}finally{set(false)}
  }}>
    <h2>{item?t('Edit round','পর্ব সম্পাদনা'):t('New round','নতুন পর্ব')}</h2>
    <div>
      {field('title',t('Programme or award','প্রোগ্রাম বা বৃত্তি'))}
      {field('round',t('Application round and scope','আবেদনের পর্ব ও পরিধি'))}
      {field('country',t('Country code','দেশের কোড'))}
      {field('cycle',t('Cycle (closing year)','শেষের বছর'),'number')}
      <label>{t('Status','অবস্থা')}<select name="status" defaultValue={d?.status??'unannounced'}>
        <option value="unannounced">{t('Unannounced','অঘোষিত')}</option>
        <option value="estimated">{t('Estimated','আনুমানিক')}</option>
        <option value="confirmed">{t('Confirmed','নিশ্চিত')}</option>
        {d?.closes&&<option value="cancelled">{t('Cancelled','বাতিল')}</option>}
      </select></label>
      {field('opens',t('Opens','শুরু'),'date',false)}
      {field('closes',t('Closes','শেষ'),'date',false)}
      {field('hour',t('Published hour only','শুধু ঘোষিত সময়'),'time',false)}
      {field('zone',t('IANA zone','সময় অঞ্চল'))}
      {field('offsetMinutes',t('UTC offset minutes if ambiguous','দ্ব্যর্থক হলে UTC পার্থক্য মিনিটে'),'number',false)}
      {field('wording',t('Date wording','তারিখের বিবরণ'))}
      {field('action',t('Monthly action','মাসিক কাজ'))}
      {field('source',t('Official HTTPS URL','সরকারি HTTPS লিংক'),'url')}
      {field('checkedOn',t('Checked on','যাচাইয়ের তারিখ'),'date')}
      {field('excerpt',t('Licensed excerpt','অনুমোদিত উদ্ধৃতি'),'text',false)}
      {field('licence',t('Licence reference','লাইসেন্স তথ্য'),'text',false)}
    </div>
    <p role="alert">{message}</p><button disabled={busy}>{t('Review and publish','পর্যালোচনা ও প্রকাশ')}</button>
  </form>
}
