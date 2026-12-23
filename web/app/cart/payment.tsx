'use client'
import {useEffect,useRef,useState} from 'react'
import type {Schema} from '../articles/model'
import {api,eligibilityHeaders} from '../eligibility/client'
import {useSettings} from '../store'
import {onForget} from '../me/reading/session'
import {money} from './model'

type Receipt=Schema['OrderReceipt']
type View=Schema['PaymentView']
export function Payment({order,admin,changed}:{order:Receipt;admin:boolean;changed:(v:View)=>void}){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [data,show]=useState<View>()
  const [note,say]=useState('')
  const [busy,lock]=useState(false)
  const [line,select]=useState('')
  const [amount,enter]=useState('')
  const [error,fail]=useState(false)
  const session=useRef<AbortSignal|undefined>(undefined)
  const retry=useRef<{key:string;signature:string}|null>(null)
  const endpoint=admin?'/v1/retail/admin/orders/{id}/payment':'/v1/retail/orders/{id}/payment'
  const id=order.id
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    session.current=signal
    const clear=onForget(()=>{controller.abort();show(undefined)})
    api.GET(endpoint,{signal,params:{path:{id}},cache:'no-store'}).then(r=>{
      if(!signal.aborted){show(r.data);fail(!r.data)}
    }).catch(()=>{if(!signal.aborted)fail(true)})
    return ()=>{controller.abort();clear()}
  },[id,endpoint])
  async function send(action:string){
    const signal=session.current
    if(!signal||signal.aborted||busy)return
    if(['refund','dispute','won','lost','decline'].includes(action)&&!confirm(t('Confirm this change to the order and its access rights?','অর্ডার ও প্রবেশাধিকার পরিবর্তন নিশ্চিত করবেন?')))return
    const target=action==='refund'&&line?line:null
    const value=target&&amount?Number(amount):null
    const signature=JSON.stringify([action,target,value])
    const key=retry.current?.signature===signature?retry.current.key:crypto.randomUUID()
    retry.current={key,signature}
    lock(true);say('')
    try{
      const r=await api.POST(endpoint,{params:{path:{id}},signal,headers:await eligibilityHeaders(),body:{key,action,line:target,amount:value}})
      if(signal.aborted)return
      if(!r.data){
        if(r.response.status===400||r.response.status===409)retry.current=null
        say(r.response.status===400?t('Verification or amount check failed.','যাচাই ব্যর্থ।'):t('Check the current status before retrying.','আবার চেষ্টা করার আগে অবস্থা দেখুন।'))
        return
      }
      retry.current=null;show(r.data);changed(r.data)
      say(t('Current status','বর্তমান অবস্থা')+' · '+r.data.state)
      if(action==='refund')enter('')
    }catch{if(!signal.aborted)say(t('Connection interrupted. Check status before retrying.','সংযোগ বিচ্ছিন্ন। অবস্থা দেখুন।'))}
    finally{lock(false)}
  }
  if(!data)return error?<button onClick={()=>location.reload()}>{t('Payment status unavailable. Retry','আবার চেষ্টা করুন')}</button>:<p>{t('Checking payment…','যাচাই হচ্ছে…')}</p>
  const state=data.state
  const simulator=data.gateway==='simulator'
  const paid=state==='paid'||state==='partial'
  const request=data.history.find(e=>['request','decline','refund'].includes(e.kind))?.kind==='request'
  const button=(action:string,name:string)=><button type="button" disabled={busy} onClick={()=>send(action)}>{name}</button>
  const labels:Record<string,string>={
    unpaid:t('Unpaid','অপরিশোধিত'),pending:t('Pending confirmation','যাচাই চলছে'),paid:t('Payment confirmed','পরিশোধিত'),
    failed:t('Payment failed','ব্যর্থ'),cancelled:t('Cancelled','বাতিল'),disputed:t('Under dispute · access suspended','বিরোধ চলছে'),
    partial:t('Partially refunded','আংশিক ফেরত'),refunded:t('Fully refunded','সম্পূর্ণ ফেরত'),chargeback:t('Dispute lost · access withdrawn','প্রবেশাধিকার প্রত্যাহার')
  }
  return <section className="settlement">
    <strong>{labels[state]??state}</strong>
    {data.gateway==='disabled'?<p>{t('Checkout disabled. No payment gateway configured for this order.','পেমেন্ট বন্ধ আছে।')}</p>:<>
      <p>{simulator?t('Local simulation · no money moves','স্থানীয় পরীক্ষা · টাকা নেওয়া হবে না'):t('SSLCOMMERZ sandbox · test payments only','SSLCOMMERZ পরীক্ষামূলক পেমেন্ট')}</p>
      {data.transaction&&<p>{t('Transaction','লেনদেন')} <code>{data.transaction}</code></p>}
      {Number(data.refunded)>0&&<p>{t('Refunded','ফেরত')} · {money(order.totals.currency,data.refunded)}</p>}
      <p role="status">{note}</p>
      {state==='unpaid'&&!admin&&button('start',t('Start test checkout','পরীক্ষামূলক পেমেন্ট শুরু'))}
      {state!=='unpaid'&&!paid&&state!=='disputed'&&!['chargeback','refunded'].includes(state)&&<>
        {simulator&&!admin&&<fieldset disabled={busy}><legend>{t('Simulate outcome','ফলাফল পরীক্ষা')}</legend>
          {button('success',t('Success','সফল'))}{button('delay',t('Delayed confirmation','বিলম্বিত'))}
          {button('failure',t('Failure','ব্যর্থ'))}{button('cancel',t('Cancel','বাতিল'))}</fieldset>}
        {!simulator&&data.redirect&&<a href={data.redirect} referrerPolicy="no-referrer">{t('Continue to hosted sandbox','স্যান্ডবক্সে যান')} ↗</a>}
        {button('reconcile',t('Reconcile payment','পেমেন্ট যাচাই'))}
      </>}
      {paid&&!admin&&order.totals.lines.flatMap(l=>l.grants).map(g=><p key={g.product.id}>
        <a href={'/me/learning/'+g.product.id}>{t('Open course','কোর্স খুলুন')} · #{g.edition}</a></p>)}
      {data.pendingRefund?<><p>{t('Refund awaiting provider confirmation','ফেরত যাচাই চলছে')}</p>{admin&&button('reconcile',t('Check refund','ফেরত যাচাই'))}</>:paid&&<>
        {request&&<p>{t('Refund requested','ফেরত চাওয়া হয়েছে')}</p>}
        {!admin&&!request&&Number(order.totals.total)>0&&button('request',t('Request refund','ফেরত চাই'))}
        {admin&&<>
          {request&&button('decline',t('Decline request','অনুরোধ বাতিল'))}
          {Number(order.totals.total)>0&&<form onSubmit={e=>{e.preventDefault();void send('refund')}}>
            <fieldset disabled={busy}><legend>{t('Refund','ফেরত')}</legend>
              <label>{t('Refund scope','পরিধি')}<select value={line} onChange={e=>{select(e.target.value);enter('')}}>
                <option value="">{t('Full remaining balance','সম্পূর্ণ বাকি অর্থ')}</option>
                {order.totals.lines.map(l=><option key={l.product.id} value={l.product.id}>{l.title} · {money(order.totals.currency,l.total)}</option>)}
              </select></label>
              {line&&<label>{t('Amount · blank for remaining line balance','পরিমাণ · ফাঁকা রাখলে পুরো বাকি অর্থ')}<input type="number" min=".01" step=".01" value={amount} onChange={e=>enter(e.target.value)}/></label>}
              <button>{t('Issue refund','ফেরত দিন')}</button>
            </fieldset>
          </form>}
          {button('dispute',t('Open dispute and suspend access','বিরোধ শুরু'))}
        </>}
      </>}
      {admin&&state==='disputed'&&<>{button('won',t('Resolve · won','জয়'))}{button('lost',t('Resolve · lost','পরাজয়'))}</>}
    </>}
    {!!data.history.length&&<details><summary>{t('Transaction history','লেনদেন ইতিহাস')}</summary>
      {data.history.map((e,i)=><p key={i}>{new Date(e.created).toLocaleString()} · {e.kind} · {money(order.totals.currency,e.amount)}</p>)}</details>}
  </section>
}
