'use client'
import {useState,useEffect,useEffectEvent} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {useCopy} from '../assessments/copy'
import {Private} from '../tools/private'
import {useRequest} from '../tools/request'
import {labels,defaults} from './links'
import './site.css'

type Ticket=Schema['SupportTicket']
type Menu=Schema['SiteMenu']
export function Support({staff=false}:{staff?:boolean}){
  return <Private><Tickets staff={staff}/></Private>
}

function Tickets({staff}:{staff:boolean}){
  const t=useCopy()
  const path=staff?'/v1/admin/support':'/v1/me/support'
  const [rows,set]=useState<Ticket[]>()
  const [page,turn]=useState(0)
  const [filter,select]=useState('')
  const {run,say,busy,status}=useRequest()
  async function list(signal:AbortSignal,index:number,view:string){
    const {data,response}=await api.GET(path,{signal,params:{query:{page:index,resolved:view===''?undefined:view==='closed'}}})
    if(!data){set(undefined);throw response.status}
    set(data);turn(index);select(view)
  }
  const init=useEffectEvent(()=>{void run(signal=>list(signal,0,''))})
  useEffect(()=>{init()},[])
  const title=staff?t('Support desk','সহায়তা কেন্দ্র'):t('My support tickets','আমার সহায়তার টিকিট')
  function compose(row?:Ticket){
    return <form onSubmit={e=>{
      e.preventDefault()
      const form=e.currentTarget
      const fields=new FormData(form)
      void run(async signal=>{
        const {data,response}=await api.POST(path,{headers:await eligibilityHeaders(),signal,body:{
          id:row?.id??null,version:row?.version??0,subject:String(fields.get('subject')??''),message:String(fields.get('message')),resolve:fields.has('resolve')}})
        if(!data){
          if([401,403].includes(response.status))set(undefined)
          if(response.status===400){say(t('Check your subject and message.','বিষয় ও বার্তা যাচাই করুন।'));return}
          throw response.status
        }
        form.reset()
        await list(signal,0,'')
        say(t('Ticket updated','টিকিট হালনাগাদ হয়েছে')+' · '+data.subject+' · '+label(data.status))
      })
    }}>
      {!row&&<label>{t('Subject','বিষয়')}<input required maxLength={100} name="subject"/></label>}
      <label>{row?t('Reply','উত্তর'):t('How can we help?','কীভাবে সাহায্য করতে পারি?')}<textarea required maxLength={2000} name="message" rows={4}/></label>
      {staff&&<label><input type="checkbox" name="resolve"/> {t('Resolve with this reply','উত্তর দিয়ে সমাধান করুন')}</label>}
      <button disabled={busy}>{row?t('Send reply','উত্তর দিন'):t('Open ticket','টিকিট খুলুন')}</button>
    </form>
  }
  function label(value:string){
    return value==='resolved'?t('Resolved','সমাধান হয়েছে'):value==='answered'?t('Answered','উত্তর এসেছে'):t('Open','খোলা')
  }
  return <div className="site-copy"><title>{title+' | LogicMaple'}</title><h1>{title}</h1>
    <p>{t('Only you and authorized staff can see this conversation. Never include passwords, payment details or private documents.','শুধু আপনি ও অনুমোদিত কর্মীরা কথোপকথন দেখতে পাবেন। পাসওয়ার্ড, পেমেন্ট তথ্য বা ব্যক্তিগত নথি দেবেন না।')}</p>
    {status}<button disabled={busy} onClick={()=>void run(s=>list(s,page,filter))}>{t('Refresh','হালনাগাদ')}</button>
    {!rows&&!busy&&<a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a>}
    {rows&&<>
      {staff?<MenuEditor/>:compose()}
      <h2>{t('Conversations','কথোপকথন')}</h2>
      <label>{t('Status','অবস্থা')}<select disabled={busy} value={filter} onChange={e=>{const v=e.target.value;void run(s=>list(s,0,v))}}>
        <option value="">{t('All','সব')}</option><option value="active">{t('Active','চলমান')}</option><option value="closed">{label('resolved')}</option>
      </select></label>
      {!rows.length&&<p role="status">{t('No tickets here.','এখানে কোনো টিকিট নেই।')}</p>}
      {rows.map(row=><article key={row.id}><h3>{row.subject} · {label(row.status)}</h3>
        {row.context&&<p><small>{t('About','বিষয়')}: {row.context}</small></p>}
        {row.messages.map((m,i)=><p key={i} className={m.staff?'staff-note':''}><strong>{m.staff?t('Support','সহায়তা'):t('Member','সদস্য')}</strong> <time dateTime={m.time}>{new Date(m.time).toLocaleString()}</time>{'\n'}{m.text}</p>)}
        {Number(row.version)<100?compose(row):<p>{t('Thread full. Open another ticket.','নতুন টিকিট খুলুন।')}</p>}</article>)}
      {page>0&&<button disabled={busy} onClick={()=>void run(s=>list(s,page-1,filter))}>{t('Previous','আগের')}</button>}
      {rows.length===10&&<button disabled={busy} onClick={()=>void run(s=>list(s,page+1,filter))}>{t('Next','পরের')}</button>}
    </>}
  </div>
}

function MenuEditor(){
  const [menu,edit]=useState<Menu>()
  const t=useCopy()
  const {run,status,busy,say}=useRequest()
  const load=useEffectEvent(()=>{void run(async signal=>{
    const {data,response}=await api.GET('/v1/navigation',{signal})
    if(!data)throw response.status
    edit(data)
  })})
  useEffect(()=>{load()},[])
  return <details><summary>{t('Edit navigation','নেভিগেশন সম্পাদনা')}</summary>{status}
    {menu&&<>
      <p>{t('Choose up to six main links. Keep Help and Policies in the footer.','সর্বোচ্চ ছয়টি প্রধান লিংক রাখুন। ফুটারে সহায়তা ও নীতিমালা রাখুন।')}</p>
      {(['header','footer'] as const).map(k=><fieldset key={k} disabled={busy}><legend>{k}</legend>
        {menu[k].map((key,i)=><div key={key}><a href={'/'+key}>{t(...labels[key])}</a>
          <button disabled={!i} aria-label={t('Move up ','উপরে ')+key} onClick={()=>{
            const links=[...menu[k]]
            links.splice(i,1);links.splice(i-1,0,key);edit({...menu,[k]:links})
          }}>↑</button>
          <button aria-label={t('Remove ','সরান ')+key} onClick={()=>edit({...menu,[k]:menu[k].filter(x=>x!==key)})}>×</button></div>)}
        <label>{t('Add link','লিংক যোগ করুন')}<select value="" onChange={e=>edit({...menu,[k]:[...menu[k],e.target.value]})}>
          <option value="" disabled>—</option>{Object.keys(labels).filter(x=>!menu[k].includes(x)).map(x=><option key={x} value={x}>{t(...labels[x])}</option>)}
        </select></label>
      </fieldset>)}
      <button disabled={busy} onClick={()=>edit({...defaults,version:menu.version})}>{t('Load defaults','প্রাথমিক তালিকা')}</button>
      <button disabled={busy||!menu.header.length||menu.header.length>6||!menu.footer.includes('help')||!menu.footer.includes('policies')} onClick={()=>void run(async signal=>{
        const {data,response}=await api.POST('/v1/navigation',{signal,headers:await eligibilityHeaders(),body:menu})
        if(!data)throw response.status
        edit(data);say(t('Navigation published','নেভিগেশন প্রকাশিত'))
      })}>{t('Publish navigation','নেভিগেশন প্রকাশ করুন')}</button>
    </>}
  </details>
}
