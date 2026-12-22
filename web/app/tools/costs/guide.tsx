'use client'

import {useEffect,useState} from 'react'
import type {components} from '../../api/schema'
import {api} from '../../eligibility/client'
import {useSettings} from '../../store'
import '../../catalogue/catalogue.css'
import './costs.css'

import {Notes} from '../../me/reading/notes'
import {Folio} from '../../reader/folio'
import {chapters} from './chapters'
export function Guide({country,initial,chapter}:{country:string;initial?:components['schemas']['GuidePage'][];chapter?:string}){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [items,set]=useState<components['schemas']['GuidePage'][]|undefined>(initial)
  const [retry,load]=useState(0)
  const [failed,fail]=useState(false)
  const [nationality,filter]=useState('')
  useEffect(()=>{
    if(initial)return
    let live=true
    api.GET('/v1/admissions/guides',{params:{query:{country}}}).then(({data})=>{
      if(live){set(data);fail(!data)}
    }).catch(()=>{if(live)fail(true)})
    return ()=>{live=false}
  },[country,retry,initial])
  const page=items?.find(x=>x.entry.guide.language===(bn?'bn':'en'))??items?.[0]
  const g=page?.entry.guide
  const entries=Object.entries(chapters)
  const index=entries.findIndex(([key])=>key===chapter)
  const url=(i:number)=>'/countries/'+encodeURIComponent(country)+'/guide?chapter='+entries[i][0]
  const edge=(i:number)=>entries[i]?{allowed:true as const,href:url(i)}:undefined
  const notes=g?.exceptions.filter(x=>!nationality||x.nationality===nationality)
  return <section className="wrap catalogue costs">
    <a href="/countries">{t('Countries','দেশ')}</a>
    <h1>{country} · {t('Study guide','পড়াশোনার নির্দেশিকা')}</h1>
    <a href="/tools/costs">{t('Calculate your budget','বাজেট হিসাব করুন')}</a>
    {failed?<button onClick={()=>{fail(false);load(n=>n+1)}}>{t('Guide unavailable. Retry','আবার চেষ্টা করুন')}</button>:
      !items?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:!g?<p>{t('No published guide yet.','নির্দেশিকা এখনো প্রকাশিত হয়নি।')}</p>:<>
        {page?.outdated&&<p role="alert">{t('Outdated guidance. Check current rules with the official source.','পুরোনো তথ্য। সরকারি উৎসে বর্তমান নিয়ম দেখুন।')}</p>}
        <p>{g.cycle} · <span lang={g.language}>{g.scope}</span> · {t('Checked','যাচাই')} {g.checkedOn} · {t('Review by','পর্যালোচনা')} {g.reviewBy}</p>
        <div className="cat-nav"><a href={g.source} rel="noreferrer">{t('Official source','সরকারি উৎস')}</a>
          <a href={g.visa} rel="noreferrer">{t('Official visa information','সরকারি ভিসা তথ্য')}</a></div>
        {index<0?<a href={url(0)}>{t('Read chapter by chapter','অধ্যায় ধরে পড়ুন')}</a>:<a href={'/countries/'+country+'/guide'}>{t('Full guide','পুরো নির্দেশিকা')}</a>}
        {index>=0?<Folio personal={<Notes title={country+' · '+entries[index][1][bn?1:0]}/>} key={chapter} title={entries[index][1][bn?1:0]} page={index+1} total={entries.length}
          previous={edge(index-1)} next={edge(index+1)}>
          <article><h2>{entries[index][1][bn?1:0]}</h2><p lang={g.language}>{g[entries[index][0] as keyof typeof chapters]}</p></article>
        </Folio>:entries.map(([key,label])=><article key={key}><h2>{label[bn?1:0]}</h2>
          <p lang={g.language}>{g[key as keyof typeof chapters]}</p></article>)}
        <h2>{t('Nationality exceptions','জাতীয়তাভিত্তিক ব্যতিক্রম')}</h2>
        <label>{t('Citizenship code','নাগরিকত্বের কোড')}<input maxLength={2} value={nationality} onChange={e=>filter(e.target.value.toUpperCase())}/></label>
        {notes?.length?notes.map((x,i)=><p key={i}><a href={x.source} rel="noreferrer">{x.nationality}</a> · <span lang={g.language}>{x.note}</span></p>):
          <p>{t('No documented exception here. Verify your situation with the authority.','এখানে ব্যতিক্রমের তথ্য নেই। কর্তৃপক্ষের কাছে যাচাই করুন।')}</p>}
      </>}
  </section>
}
