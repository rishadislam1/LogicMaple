'use client'
import {useEffect,useState,useRef} from 'react'
import type {Schema} from '../articles/model'
import {api,eligibilityHeaders} from '../eligibility/client'
import {useSettings} from '../store'
import {onForget} from '../me/reading/session'
import {money} from './model'
import {Receipt} from './summary'

type Plan=Schema['CouponPlan']
const blank:Plan={code:'',percent:10,cap:1,active:true,start:'',end:'',revision:0}
const coupons='/v1/retail/admin/coupons'
function local(value:string){
  if(!value)return ''
  const d=new Date(value)
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export function Orders({id,admin=false}:{id?:string;admin?:boolean}){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [rows,list]=useState<Schema['OrderSummary'][]>([])
  const [receipt,show]=useState<Schema['OrderReceipt']>()
  const [campaigns,update]=useState<Schema['CouponUsage'][]>([])
  const [prices,history]=useState<Schema['PriceEntry'][]>()
  const [plan,edit]=useState(blank)
  const [query,search]=useState({q:'',page:0})
  const [state,set]=useState('loading')
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const session=useRef<AbortSignal|undefined>(undefined)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();list([]);show(undefined);update([]);set('denied')})
    async function load(){
      if(id){
        const r=await api.GET('/v1/retail/orders/{id}',{params:{path:{id}},signal,cache:'no-store'})
        if(signal.aborted)return
        if(!r.data){set([401,403,404].includes(r.response.status)?'denied':'error');return}
        show(r.data)
      }else{
        const r=await api.GET(admin?'/v1/retail/admin/orders':'/v1/retail/orders',{params:{query},signal,cache:'no-store'})
        if(signal.aborted)return
        if(!r.data){set([401,403].includes(r.response.status)?'denied':'error');return}
        list(r.data)
        if(admin){
          const c=await api.GET(coupons,{signal,cache:'no-store'})
          if(signal.aborted)return
          if(!c.data)throw Error()
          update(c.data)
        }
      }
      set('ready')
    }
    load().catch(()=>{if(!signal.aborted)set('error')})
    return ()=>{controller.abort();clear()}
  },[admin,id,query])
  async function run(fn:(s:AbortSignal)=>Promise<void>){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    lock(true);say('')
    try{await fn(signal)}catch{if(!signal.aborted)say(t('Check the details or refresh and retry.','তথ্য যাচাই করে আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function page(n:number,q=query.q){show(undefined);set('loading');search({q,page:n})}
  const title=admin?t('Retail orders','বিক্রয় অর্ডার'):t('My orders','আমার অর্ডার')
  return <section className="academy retail"><title>{title+' | LogicMaple'}</title>
    <nav><a href="/courses">LogicMaple Academy</a>{admin?<a href="/admin">{t('Admin','প্রশাসন')}</a>:<a href="/me/orders">{title}</a>}</nav>
    <h1>{title}</h1><p role="status">{message}</p>
    {state==='loading'?<p>{t('Loading…','লোড হচ্ছে…')}</p>:state==='denied'?<p>{t('Access denied.','অনুমতি নেই।')} <a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a></p>:
      state==='error'?<button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>:<>
      {receipt&&<Receipt order={receipt} admin={admin} changed={v=>list(rows.map(o=>o.id===receipt.id?{...o,status:v.state,refundRequested:v.history.find(e=>['request','decline','refund'].includes(e.kind))?.kind==='request'}:o))}/>}
      {!id&&<><form className="academy-bar" onSubmit={e=>{e.preventDefault();page(0,String(new FormData(e.currentTarget).get('q')??''))}}>
        <input type="search" name="q" defaultValue={query.q} maxLength={64} aria-label={t('Invoice, order ID or coupon','ইনভয়েস, অর্ডার বা কুপন')} placeholder={t('Invoice, order ID or coupon','ইনভয়েস, অর্ডার বা কুপন')}/>
        <button>{t('Search','খুঁজুন')}</button></form>
        {!rows.length&&<p>{t('No orders found.','অর্ডার নেই।')}</p>}
        {rows.map(o=>{
          const label=o.invoice+' · '+new Date(o.created).toLocaleDateString()+' · '+money(o.currency,o.total)+' · '+(o.status??'unpaid')+(o.refundRequested?' · '+t('Refund requested','ফেরত চাওয়া হয়েছে'):'')
          return admin?<button key={o.id} disabled={busy} onClick={()=>run(async signal=>{
            const r=await api.GET('/v1/retail/admin/orders/{id}',{params:{path:{id:o.id}},signal,cache:'no-store'})
            if(!r.data||signal.aborted)throw Error()
            show(r.data);window.scrollTo(0,0)
          })}>{label}</button>:<a key={o.id} className="order-link" href={'/me/orders/'+o.id+'/invoice'}>{label}</a>
        })}
        {query.page>0&&<button onClick={()=>page(query.page-1)}>{t('Previous','আগের')}</button>}
        {rows.length===25&&<button onClick={()=>page(query.page+1)}>{t('Next','পরের')}</button>}</>}
      {admin&&<>
        <h2>{t('Price history','মূল্যের ইতিহাস')}</h2>
        <form className="academy-bar" onSubmit={e=>{
          e.preventDefault()
          const product=String(new FormData(e.currentTarget).get('product')).trim()
          void run(async signal=>{
            const r=await api.GET('/v1/retail/admin/prices/{id}',{params:{path:{id:product}},signal})
            if(!r.data||signal.aborted)throw Error()
            history(r.data)
          })
        }}><label>{t('Course or bundle ID','কোর্স বা বান্ডেল আইডি')} <input name="product" required/></label>
          <button disabled={busy}>{t('Find prices','মূল্য খুঁজুন')}</button></form>
        {prices&&!prices.length&&<p>{t('No approved prices.','মূল্য নেই।')}</p>}
        {prices?.map(p=><p key={p.edition}>{p.title} · #{p.edition} · {new Date(p.release).toLocaleString()} · {p.prices.map(x=>money(x.currency,x.amount)).join(' / ')}</p>)}
        <h2>{t('Discount campaigns','ছাড়ের প্রচার')}</h2>
        {campaigns.map(c=><button key={c.plan.code} onClick={()=>edit(c.plan)}>{c.plan.code} · {c.plan.percent}% · {c.used}/{c.plan.cap} {!c.plan.active&&t('Paused','বন্ধ')}</button>)}
        <button onClick={()=>edit(blank)}>{t('New coupon','নতুন কুপন')}</button>
        <form onSubmit={e=>{
          e.preventDefault()
          void run(async signal=>{
            const r=await api.POST(coupons,{body:plan,signal,headers:await eligibilityHeaders()})
            if(!r.data||signal.aborted)throw Error()
            edit(r.data.plan);update([r.data,...campaigns.filter(c=>c.plan.code!==r.data?.plan.code)]);say(t('Campaign saved','সংরক্ষিত'))
          })
        }}><fieldset disabled={busy}><legend>{t('Once per buyer · dates in local time','প্রতি ক্রেতা একবার · স্থানীয় সময়')}</legend>
          <label>{t('Code','কোড')}<input required disabled={!!plan.revision} maxLength={32} pattern="[A-Za-z0-9\-]+" value={plan.code} onChange={e=>edit({...plan,code:e.target.value.toUpperCase()})}/></label>
          <label>{t('Discount %','ছাড় %')}<input type="number" required min={1} max={100} value={plan.percent} onChange={e=>edit({...plan,percent:Number(e.target.value)})}/></label>
          <label>{t('Total uses','ব্যবহার সীমা')}<input type="number" required min={1} value={plan.cap} onChange={e=>edit({...plan,cap:Number(e.target.value)})}/></label>
          {(['start','end'] as const).map(k=><label key={k}>{k==='start'?t('Start','শুরু'):t('End','শেষ')}<input required type="datetime-local" value={local(plan[k])} onChange={e=>edit({...plan,[k]:e.target.value?new Date(e.target.value).toISOString():''})}/></label>)}
          <label><input type="checkbox" checked={plan.active} onChange={e=>edit({...plan,active:e.target.checked})}/>{t('Active','সক্রিয়')}</label>
          <button className="primary">{t('Save campaign','সংরক্ষণ করুন')}</button>
        </fieldset></form>
      </>}
    </>}
  </section>
}
