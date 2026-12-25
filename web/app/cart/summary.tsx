'use client'
import type {Schema} from '../articles/model'
import {useSettings} from '../store'
import '../courses/academy.css'
import './retail.css'

import {money} from './model'
import {Payment} from './payment'
export function Summary({totals:x}:{totals:Schema['RetailTotals']}){
  const bn=useSettings().language==='bn'
  const format=(n:number|string)=>money(x.currency,n)
  return <section className="bill">
    {x.lines.map(l=><div key={l.product.id}><span>{l.title} · {bn?'সংস্করণ':'Edition'} {l.edition}
      <small>{l.grants.length} {bn?'অধিকার':'access rights'} · {format(l.price)} − {format(l.discount)} + {format(l.tax)}
        {l.listPrice!=null&&<> · {bn?'আলাদাভাবে':'Bought separately'} <s>{format(l.listPrice)}</s> · {bn?'সাশ্রয়':'you save'} {format(Number(l.listPrice)-Number(l.price))}</>}</small></span><strong>{format(l.total)}</strong></div>)}
    <div>{bn?'উপমোট':'Subtotal'}<span>{format(x.subtotal)}</span></div>
    <div>{bn?'ছাড়':'Discount'} {x.code}<span>− {format(x.discount)}</span></div>
    <div>{bn?'কর':'Tax'}<span>{x.taxPercent===null?(bn?'নির্ধারিত নয়':'Not configured'):x.taxPercent+'% · '+format(x.tax)}</span></div>
    <div><strong>{bn?'মোট':'Total'}</strong><strong>{format(x.total)}</strong></div>
  </section>
}
export function Receipt({order:o,admin,changed}:{order:Schema['OrderReceipt'];admin:boolean;changed:(v:Schema['PaymentView'])=>void}){
  const bn=useSettings().language==='bn'
  return <article className="receipt"><h2>{bn?'অর্ডার রসিদ':'Order receipt'}</h2>
    <Payment key={o.id} order={o} admin={admin} changed={changed}/>
    <p>{o.invoice}<br/>{new Date(o.created).toLocaleString()}</p>
    <address>{o.billing.name} {o.billing.company}<br/>{o.billing.address} · {o.billing.country}</address>
    <Summary totals={o.totals}/>
    <details><summary>{bn?'অর্ডারের আইটেম':'Ordered items'}</summary>
      {o.totals.lines.map(l=><section key={l.product.id}><h3>{l.title}</h3><code>{l.product.id}</code>
        {l.grants.map(g=><p key={g.product.id}>{g.right} · #{g.edition} · {g.product.id}</p>)}</section>)}
    </details>
    <button onClick={()=>window.print()}>{bn?'প্রিন্ট করুন':'Print receipt'}</button>
  </article>
}
