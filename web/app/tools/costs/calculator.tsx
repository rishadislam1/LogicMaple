'use client'

import {useState} from 'react'
import {useSettings} from '../../store'
import {api,eligibilityHeaders} from '../../eligibility/client'
import type {components} from '../../api/schema'
import '../../catalogue/catalogue.css'
import './costs.css'

type Schema=components['schemas']
const costs:Record<string,[string,string,string]>={
  tuition:['Tuition','টিউশন','year'],visa:['Visa','ভিসা','once'],tests:['Tests','পরীক্ষা','once'],
  insurance:['Insurance','বিমা','year'],travel:['Travel','যাতায়াত','once'],rent:['Rent','ভাড়া','month'],
  food:['Food','খাবার','month'],fees:['Other fees','অন্যান্য ফি','semester'],deposit:['Refundable deposit','ফেরতযোগ্য জামানত','once'],
  scholarship:['Scholarship deduction','বৃত্তি বাদ','year'],proof:['Proof of funds','আর্থিক প্রমাণ','once']
}
export function Calculator(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [result,set]=useState<Schema['StudyBudget']>()
  const [busy,lock]=useState(false)
  const [error,fail]=useState(false)
  function summary(currency:string,a:Schema['BudgetPeriod'],b:Schema['BudgetPeriod']){
    const rows:[keyof typeof a,string][]=[
      ['expenses',t('Gross expenses','মোট ব্যয়')],['scholarship',t('Scholarship applied','বৃত্তি সমন্বয়')],
      ['net',t('Net cost','নিট ব্যয়')],['refundable',t('Refundable deposit','ফেরতযোগ্য জামানত')],
      ['cashNeeded',t('Cash needed','প্রয়োজনীয় অর্থ')],['proof',t('Evidence only · excluded','শুধু প্রমাণ · যোগ হয়নি')]]
    const show=(n:number|string|null)=>n===null?'—':Number(n).toLocaleString(bn?'bn':'en',{maximumFractionDigits:2})
    return <table><caption>{t('Estimated budget','আনুমানিক বাজেট')} · {currency}</caption>
      <thead><tr><th>{t('Item','খাত')}</th><th>{t('First year','প্রথম বছর')}</th><th>{t('Full degree','সম্পূর্ণ ডিগ্রি')}</th></tr></thead>
      <tbody>{rows.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{show(a[key])}</td><td>{show(b[key])}</td></tr>)}</tbody>
    </table>
  }
  const quote=result?.quote
  return <section className="wrap catalogue costs">
    <h1>{t('Study budget','পড়াশোনার বাজেট')}</h1>
    <p>{t('Enter all amounts in one currency. Blank amounts are excluded. Each started year or six-month semester is charged in full.',
      'সব পরিমাণ একই মুদ্রায় লিখুন। ফাঁকা খাত বাদ যাবে। প্রতি শুরু হওয়া বছর বা ছয় মাসের সেমিস্টারের পুরো খরচ ধরা হবে।')}</p>
    <p>{t('Scholarships reduce expenses up to the total cost. Deposits affect cash needed. Proof of funds is shown separately.',
      'বৃত্তি সর্বোচ্চ মোট খরচ পর্যন্ত বাদ যায়। জামানত প্রয়োজনীয় অর্থে যোগ হয়। আর্থিক প্রমাণ আলাদা দেখানো হয়।')}</p>
    <form onChange={()=>{set(undefined);fail(false)}} onSubmit={async e=>{
      e.preventDefault()
      const data=new FormData(e.currentTarget)
      const val=(name:string)=>String(data.get(name)??'')
      const lines=Object.keys(costs).filter(k=>val(k)!=='').map(kind=>({kind,amount:val(kind),period:val(kind+'Period')||'once'}))
      if(!lines.length){fail(true);return}
      lock(true);fail(false)
      try{
        const response=await api.POST('/v1/admissions/budget',{headers:await eligibilityHeaders(),body:{
          currency:val('currency').toUpperCase(),target:val('target').toUpperCase(),months:Number(val('months')),lines}})
        if(!response.data)throw Error()
        set(response.data)
      }catch{fail(true)}finally{lock(false)}
    }}>
      <fieldset disabled={busy}><legend>{t('Your assumptions','আপনার হিসাব')}</legend>
        <div className="cat-search">
          <label>{t('Duration in months','মেয়াদ মাসে')}<input type="number" min="1" max="144" name="months" required/></label>
          <label>{t('Input currency','মূল মুদ্রা')}<input name="currency" defaultValue="EUR" required pattern="[a-zA-Z]{3}"/></label>
          <label>{t('Compare in','তুলনার মুদ্রা')}<input name="target" defaultValue="BDT" required pattern="[a-zA-Z]{3}"/></label>
        </div>
        {Object.entries(costs).map(([key,[en,local,period]])=><div className="cost-row" key={key}>
          <label>{t(en,local)}<input name={key} type="number" min="0" max="1000000000" step="0.01"/></label>
          {!['proof','deposit'].includes(key)&&<select name={key+'Period'} aria-label={t(en,local)+t(' frequency',' সময়কাল')} defaultValue={period}>
            <option value="once">{t('Once','একবার')}</option><option value="month">{t('Monthly','মাসিক')}</option>
            <option value="semester">{t('Per semester','প্রতি সেমিস্টার')}</option><option value="year">{t('Annually','বার্ষিক')}</option>
          </select>}
        </div>)}
        <button>{busy?t('Calculating…','হিসাব হচ্ছে…'):t('Calculate budget','বাজেট হিসাব করুন')}</button>
      </fieldset>
    </form>
    {error&&<p role="alert">{t('Enter at least one amount and check the currency codes. Retry if unavailable.','অন্তত একটি পরিমাণ দিন ও মুদ্রার কোড যাচাই করে আবার চেষ্টা করুন।')}</p>}
    {result&&<div aria-live="polite">
      {summary(result.currency,result.firstYear,result.degree)}
      {result.fxStatus==='missing'&&<p>{t('No rate available. Conversion withheld.','বিনিময় হার নেই। রূপান্তর করা হয়নি।')}</p>}
      {result.fxStatus==='stale'&&<p>{t('Rate older than 72 hours. Conversion withheld.','হার ৭২ ঘণ্টার বেশি পুরোনো। রূপান্তর করা হয়নি।')}</p>}
      {quote&&<p><a href={quote.source} rel="noreferrer">{t('Rate source','হারের উৎস')}</a> · 1 {quote.base} = {quote.rate} {quote.counter} · {quote.observed}</p>}
      {quote&&result.convertedFirst&&result.convertedDegree&&summary(quote.base===result.currency?quote.counter:quote.base,result.convertedFirst,result.convertedDegree)}
    </div>}
    <a href="/countries">{t('Explore country guides','দেশের নির্দেশিকা দেখুন')}</a>
  </section>
}
