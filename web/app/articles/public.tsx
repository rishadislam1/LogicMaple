'use client'
import {go} from '../go'
import {Discussion} from '../community/thread'

import {useEffect,useState} from 'react'
import {useSettings} from '../store'
import {api} from '../eligibility/client'
import {href,search,type Schema} from './model'
import {Notes} from '../me/reading/notes'
import {Folio} from '../reader/folio'
import {Reading} from './reading'
import '../catalogue/catalogue.css'
import {ShareWhatsApp} from '../updates/share'
import './articles.css'

function useText(){
  const bn=useSettings().language==='bn'
  return (en:string,local:string)=>bn?local:en
}
export function Library({q,language,page,initial}:{q:string;language:string;page:number;initial?:Schema['ArticlePage']}){
  const t=useText()
  const [data,set]=useState(initial)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    if(initial)return
    let active=true
    api.GET('/v1/articles',{params:{query:{q,language,page}}}).then(r=>{
      if(active){set(r.data);fail(!r.data)}
    }).catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[initial,q,language,page])
  const link=(n:number)=>search(q)+'&language='+language+'&page='+n
  return <section className="catalogue wrap articles">
    <h1>{t('Free articles','বিনামূল্যের প্রবন্ধ')}</h1>
    <form className="cat-search">
      <label>{t('Search articles, topics or authors','প্রবন্ধ, বিষয় বা লেখক খুঁজুন')}<input name="q" defaultValue={q} maxLength={150}/></label>
      <label>{t('Language','ভাষা')}<select name="language" defaultValue={language}>
        <option value="">{t('All languages','সব ভাষা')}</option><option value="en">English</option><option value="bn">বাংলা</option>
      </select></label>
      <button>{t('Search','খুঁজুন')}</button><a href="/articles/rss.xml">RSS</a>
    </form>
    {failed?<button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>:
      !data?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:!data.items.length?<p>{q||language?t('No matches','মিল নেই'):t('No articles published yet.','কোনো প্রবন্ধ প্রকাশিত হয়নি।')}</p>:
      data.items.map(a=><article className="story" lang={a.language} key={a.id}>
        <div className="cat-nav">{[a.topic,a.series,...a.tags.split(',')].map(s=>s.trim()).filter(Boolean).map((s,i)=><a key={i} href={search(s)}>{s}</a>)}</div>
        <h2><a href={href(a)}>{a.title}</a></h2><p>{a.summary}</p>
        <a href={search(a.author)}>{a.author}</a> · {a.minutes} {t('min read','মিনিট')}
      </article>)}
    <nav className="cat-nav" aria-label={t('Article pages','প্রবন্ধের পৃষ্ঠা')}>
      {page>0&&<a href={link(page-1)}>{t('Previous','আগে')}</a>}
      {data?.more&&<a href={link(page+1)}>{t('Next','পরে')}</a>}
    </nav>
  </section>
}

export function Reader({language,slug,initial}:{language:string;slug:string;initial?:Schema['ArticleReader']}){
  const t=useText()
  const [data,set]=useState(initial)
  const [status,report]=useState(0)
  useEffect(()=>{
    if(initial)return
    let active=true
    api.GET('/v1/articles/read/{language}/{slug}',{params:{path:{language,slug}}}).then(r=>{
      if(!active)return
      if(r.data&&r.data.edition.content.slug!==slug){go(href(r.data.edition.content),true);return}
      set(r.data);report(r.response.status)
    }).catch(()=>{if(active)report(503)})
    return ()=>{active=false}
  },[initial,language,slug])
  const a=data?.edition.content
  const pos=data?.position
  const edge=(slug?:string|null)=>slug?{allowed:true as const,href:href({language,slug})}:undefined
  return <section className="catalogue wrap articles">
    <title>{a?a.title+' | LogicMaple':'Articles | LogicMaple'}</title>
    {a&&data?<><meta name="description" content={a.summary}/><meta name="author" content={a.author.name}/>
      <meta property="og:type" content="article"/><meta property="og:title" content={a.title}/>
      <meta property="og:description" content={a.summary}/><link rel="canonical" href={href(a)}/>
      {[a,...data.translations].map(x=><link key={x.language} rel="alternate" hrefLang={x.language} href={href(x)}/>)}</>:<meta name="robots" content="noindex"/>}
    <div className="cat-buttons"><a href="/articles">{t('All articles','সব প্রবন্ধ')}</a>
      {data?.translations.map(a=><a key={a.id} lang={a.language} href={href(a)}>{a.title}</a>)}
      {data&&<button onClick={()=>window.print()}>{t('Print article','প্রিন্ট')}</button>}
      {a&&<ShareWhatsApp path={href(a)} title={a.title}/>}
    </div>
    {data?<><p>{data.edition.release?.slice(0,10)}</p><Folio personal={<Notes title={data.edition.content.title}/>} key={slug} title={a?.series||data.edition.content.title}
        page={Number(pos?.page??1)} total={Number(pos?.total??1)} previous={edge(pos?.previous)} next={edge(pos?.next)}>
        <Reading content={data.edition.content}/></Folio><Discussion kind="article" topic={data.edition.id}/></>:
      !status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:status===404?<p>{t('Article not found','প্রবন্ধ পাওয়া যায়নি')}</p>:
      <button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>}
  </section>
}
