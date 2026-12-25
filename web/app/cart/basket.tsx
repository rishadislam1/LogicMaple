'use client'
import {go} from '../go'
import {useEffect,useRef,useState} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import type {Schema} from '../articles/model'
import {onForget} from '../me/reading/session'
import {useSettings} from '../store'
import {cart,key,money} from './model'
import {Summary} from './summary'

export function Basket({checkout=false}:{checkout?:boolean}){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [items,put]=useState<Schema['ProductRef'][]>([])
  const [offers,list]=useState<Schema['CourseOffer'][]>([])
  const [currency,choose]=useState('BDT')
  const [code,coupon]=useState('')
  const [quote,review]=useState<Schema['RetailQuote']>()
  const [billing,invoice]=useState<Schema['InvoiceDetails']>({name:'',address:'',country:'',company:null})
  const [status,set]=useState('loading')
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const session=useRef<AbortSignal|undefined>(undefined)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();set('signin');review(undefined);invoice({name:'',address:'',country:'',company:null})})
    async function load(){
      const products=cart()
      const r=await api.GET('/v1/courses',{signal,cache:'no-store'})
      if(!r.data)throw Error()
      if(signal.aborted)return
      const tools=await api.GET('/v1/licensing/offers',{signal,cache:'no-store'})
      if(signal.aborted)return
      // Tool variants and course-plus-tool bundles are priced in BDT and keyed by their variant.
      const all=[...r.data,...(tools.data??[]).map(x=>({id:x.offer.id,title:x.offer.title,prices:[{currency:'BDT',amount:x.offer.priceBdt}]}))] as Schema['CourseOffer'][]
      put(products);list(all)
      const currencies=all.filter(o=>products.some(p=>p.id===o.id)).map(o=>o.prices.map(p=>p.currency))
      const common=currencies[0]?.filter(c=>currencies.every(cs=>cs.includes(c)))??[]
      choose(common.includes('BDT')?'BDT':common[0]??'')
      if(checkout){
        const me=await api.GET('/v1/auth/me',{signal,cache:'no-store'})
        if(signal.aborted)return
        if(!me.data){set([401,403].includes(me.response.status)?'signin':'error');return}
      }
      set('ready')
    }
    load().catch(()=>{if(!signal.aborted)set('error')})
    return ()=>{controller.abort();clear()}
  },[checkout])
  const rows=items.map(i=>offers.find(o=>o.id===i.id))
  const currencies=rows[0]?.prices.map(p=>p.currency).filter(c=>rows.every(o=>o?.prices.some(p=>p.currency===c)))??[]
  async function submit(){
    const signal=session.current
    if(busy||signal?.aborted)return
    lock(true);say('')
    try{
      const headers=await eligibilityHeaders()
      const r=quote?await api.POST('/v1/retail/orders',{headers,signal,body:{quote:quote.id,total:quote.totals.total,currency,billing}}):
        await api.POST('/v1/retail/quotes',{headers,signal,body:{products:items,currency,code:code.trim()||null}})
      if(signal?.aborted)return
      if(!r.data){
        if([401,403].includes(r.response.status))set('signin')
        review(undefined)
        say(r.response.status===409?t('Quote expired or changed. Review again.','আবার যাচাই করুন।'):(r.error as {title?:string})?.title||t('Review your cart and billing details.','তথ্য যাচাই করুন।'))
      }else if('expires' in r.data)review(r.data)
      else{
        sessionStorage.removeItem(key)
        go('/me/orders/'+r.data.id+'/invoice')
      }
    }catch{say(t('Connection interrupted. Retry this request.','সংযোগ বিচ্ছিন্ন। আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  const title=checkout?t('Checkout','চেকআউট'):t('Your cart','কার্ট')
  return <section className="academy retail"><title>{title+' | LogicMaple'}</title>
    <nav><a href="/courses">LogicMaple Academy</a><a href="/cart">{t('Cart','কার্ট')}</a><a href="/me/orders">{t('Orders','অর্ডার')}</a></nav>
    <h1>{title}</h1><p role="status">{message}</p>
    {status==='loading'?<p>{t('Loading…','লোড হচ্ছে…')}</p>:status==='error'?<button onClick={()=>location.reload()}>{t('Cart unavailable. Retry','আবার চেষ্টা করুন')}</button>:
      status==='signin'?<a href="/auth/sign-in?next=/checkout">{t('Sign in to continue checkout','সাইন ইন করুন')}</a>:
      !items.length?<p>{t('Your cart is empty.','কার্ট খালি।')} <a href="/courses">{t('Browse courses','কোর্স দেখুন')}</a></p>:
      quote?<><h2>{t('Review order','অর্ডার যাচাই')}</h2><p>{billing.name} · {billing.company} · {billing.address} · {billing.country}</p>
        <Summary totals={quote.totals}/><p>{t('Quote valid until','মেয়াদ')} {new Date(quote.expires).toLocaleString()}</p>
        <p>{t('This creates an unpaid order. No charge or access grant.','এটি অপরিশোধিত অর্ডার। অর্থ নেওয়া হবে না।')}</p>
        <button disabled={busy} onClick={()=>review(undefined)}>{t('Edit','সম্পাদনা')}</button>
        <button className="primary" disabled={busy} onClick={submit}>{t('Place unpaid order','অর্ডার দিন')}</button></>:
      <><div className="bill">{items.map((p,i)=>{
        const o=rows[i],price=o?.prices.find(x=>x.currency===currency)
        return <div key={p.id}><span>{o?.title||t('Unavailable','অনুপলব্ধ')}<small>{price&&money(currency,price.amount)}</small></span>
          <button disabled={busy} onClick={()=>{
            const next=items.filter(x=>x.id!==p.id)
            try{
              sessionStorage.setItem(key,JSON.stringify(next));put(next);say('')
              const left=offers.filter(o=>next.some(x=>x.id===o.id))
              choose(current=>left.every(o=>o.prices.some(x=>x.currency===current))?current:
                left[0]?.prices.map(x=>x.currency).find(c=>left.every(o=>o.prices.some(x=>x.currency===c)))??'')
            }catch{set('error')}
          }}>{t('Remove','সরান')}</button></div>
      })}</div>
      {!currencies.length?<p role="alert">{t('Items must be available in one currency. Remove unavailable or conflicting items.','একই মুদ্রার পণ্য রাখুন।')}</p>:
        !checkout?<a className="retail-next" href="/checkout">{t('Continue to checkout','চেকআউট করুন')} →</a>:
        <form onSubmit={e=>{e.preventDefault();void submit()}}><fieldset disabled={busy}><legend>{t('Invoice details','বিলের তথ্য')}</legend>
          <label>{t('Currency','মুদ্রা')}<select value={currency} onChange={e=>choose(e.target.value)}>{currencies.map(c=><option key={c}>{c}</option>)}</select></label>
          <label>{t('Name','নাম')}<input required maxLength={120} autoComplete="name" value={billing.name} onChange={e=>invoice({...billing,name:e.target.value})}/></label>
          <label>{t('Company (optional)','প্রতিষ্ঠান (ঐচ্ছিক)')}<input maxLength={150} autoComplete="organization" value={billing.company??''} onChange={e=>invoice({...billing,company:e.target.value||null})}/></label>
          <label>{t('Billing address','ঠিকানা')}<textarea required maxLength={350} autoComplete="billing street-address" value={billing.address} onChange={e=>invoice({...billing,address:e.target.value})}/></label>
          <label>{t('Country code (2 letters)','দেশের কোড (২ অক্ষর)')}<input required autoComplete="billing country" pattern="[A-Z]{2}" maxLength={2} value={billing.country} onChange={e=>invoice({...billing,country:e.target.value.toUpperCase()})}/></label>
          <label>{t('Discount code (optional)','ছাড়ের কোড (ঐচ্ছিক)')}<input maxLength={32} value={code} onChange={e=>coupon(e.target.value)}/></label>
          <button className="primary">{t('Review order','অর্ডার যাচাই')}</button>
        </fieldset></form>}</>}
  </section>
}
