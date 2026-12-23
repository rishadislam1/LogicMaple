'use client'
import {useState} from 'react'
import {api,eligibilityHeaders} from '../eligibility/client'
import {useCopy} from '../assessments/copy'
import {searchUrl,type SearchFields} from '../search/model'
import './tools.css'

export function Natural(){
  const t=useCopy()
  const [fields,set]=useState<SearchFields>()
  const [busy,wait]=useState(false)
  const [error,fail]=useState(false)
  return <details className="lm-tools">
    <summary>{t('Describe a programme','প্রোগ্রামের বিবরণ দিন')}</summary>
    <form onSubmit={async e=>{
      e.preventDefault()
      const body=String(new FormData(e.currentTarget).get('query'))
      wait(true);fail(false);set(undefined)
      try{
        const {data}=await api.POST('/v1/admissions/tools/filters',{headers:await eligibilityHeaders(),body})
        if(!data)throw Error()
        set(data)
      }catch{fail(true)}finally{wait(false)}
    }}>
      <label>{t('Try “English masters in Germany”','যেমন জার্মানিতে ইংরেজি মাস্টার্স')}
        <input name="query" required maxLength={160}/></label>
      <button disabled={busy}>{busy?'…':t('Suggest filters','ফিল্টার দেখান')}</button>
    </form>
    {error&&<p role="alert">{t('Suggestions unavailable. Use regular search.','সাধারণ অনুসন্ধান ব্যবহার করুন।')}</p>}
    {fields&&<div className="tool-chips">{Object.entries(fields).map(([key,value])=>key!=='kind'&&value&&
      <span key={key}><label>{key}
        {key==='degree'||value==='true'&&key!=='q'?<select value={value} onChange={e=>set({...fields,[key]:e.target.value})}>
          {key==='degree'?['Bachelor','Master','Integrated','Doctorate'].map((s,i)=><option key={s} value={i}>{s}</option>):<><option value="true">{t('Yes','হ্যাঁ')}</option><option value="">{t('Any','সব')}</option></>}
        </select>:<input value={value} onChange={e=>set({...fields,[key]:e.target.value})}/>}</label>
        <button aria-label={t('Remove ','সরান ')+key} onClick={()=>set({...fields,[key]:undefined})}>×</button></span>)}
      <a href={searchUrl(fields)}>{t('Find programmes','প্রোগ্রাম খুঁজুন')} →</a></div>}
  </details>
}
