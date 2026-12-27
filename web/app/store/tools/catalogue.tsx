'use client'

import {useState} from 'react'
import Image from 'next/image'
import {ArrowUpRight, Blocks, SlidersHorizontal} from 'lucide-react'
import {directory} from '../../store'
import {api} from '../../eligibility/client'
import {useCopy} from '../../assessments/copy'
import type {Schema} from '../../articles/model'
import './tools.css'
import {Variants} from './variants'

export type ProductData=Schema['Automation']
export type Detail=Schema['ToolDetail']
type Filters=Record<string,string>
import {platforms} from './platforms'
const tools=directory.injectEndpoints({endpoints:build=>({
  automation:build.query<Schema['ToolPage'],Filters>({
    async queryFn(f,{signal}){
      try{
        const {data,response}=await api.GET('/v1/automation',{signal,params:{query:{
          q:f.q,category:f.category,useCase:f.useCase,os:f.os,format:f.format,
          min:f.min?Number(f.min):undefined,max:f.max?Number(f.max):undefined,page:Number(f.page||0)
        }}})
        if(data)return {data}
        return {error:response.status===400?'busy':'unavailable'}
      }catch{return {error:'offline'}}
    }
  }),
  automationProduct:build.query<Detail,string>({
    keepUnusedDataFor:0,
    async queryFn(slug,{signal}){
      try{
        const {data,response}=await api.GET('/v1/automation/products/{slug}',{signal,params:{path:{slug}}})
        if(data)return {data}
        return {error:response.status===404?'denied':'unavailable'}
      }catch{return {error:'offline'}}
    }
  })
})})

function price(value:number|string){return '৳'+Number(value).toLocaleString('en-BD',{maximumFractionDigits:2})}
function Results({filters,compact=false}:{filters:Filters;compact?:boolean}){
  const t=useCopy()
  const {currentData:data,error,refetch}=tools.useAutomationQuery(filters,{refetchOnMountOrArgChange:true})
  if(error)return <p role="alert">{error==='busy'?t('Check the filters and price range.','ফিল্টার ও মূল্য দেখুন।'):t('Could not load tools.','টুল লোড হয়নি।')} <button onClick={refetch}>{t('Retry','আবার চেষ্টা')}</button></p>
  if(!data)return <p role="status">{t('Loading tools…','টুল লোড হচ্ছে…')}</p>
  const page=Number(filters.page||0)
  const link=(n:number)=>'/store/tools?'+new URLSearchParams({...filters,page:String(n)})
  return <>
    {!data.items.length&&<p role="status">{t('No published tools match this selection.','এই ফিল্টারে প্রকাশিত টুল নেই।')} <a href="/store/tools">{t('View catalogue','সব টুল')}</a></p>}
    <div className="tool-grid">{data.items.slice(0,compact?3:20).map(item=>
      <a className="tool-card" key={item.id} href={'/store/tools/'+item.slug}>
        <span><Blocks aria-hidden size={20}/> {item.category} <ArrowUpRight aria-hidden size={18}/></span>
        <strong>{item.title}</strong><p>{item.summary}</p>
        <small>{item.useCase} · {item.formats.join(' / ').toUpperCase()}</small>
        <footer>{item.systems.join(' · ')} <b>{price(item.priceBdt)}</b></footer>
      </a>)}</div>
    {!compact&&<nav>{page>0&&<a href={link(page-1)}>{t('Previous','আগের')}</a>} {data.more&&<a href={link(page+1)}>{t('Next','পরের')}</a>}</nav>}
  </>
}

export function ToolSearch({q}:{q?:string}){
  const t=useCopy()
  return <section className="automation tool-search">
    <a href={'/store/tools?q='+encodeURIComponent(q||'')}>{t('Automation tools · One-time licences','অটোমেশন টুল · এককালীন লাইসেন্স')}</a>
    {' · '}<a href="/tools">{t('Free student utilities','বিনামূল্যে শিক্ষার্থী টুল')}</a>
    {q&&<Results compact filters={{q}}/>}
  </section>
}

export function Catalogue({filters:f}:{filters:Filters}){
  const t=useCopy()
  return <section className="automation">
    <title>{`${t('Automation tools','অটোমেশন টুল')} | LogicMaple`}</title>
    <header className="tool-band"><small>LogicMaple / {t('Store','স্টোর')}</small>
      <h1>{t('Automation tools','অটোমেশন টুল')}</h1>
      <p>{t('One-time licences for everyday workflows. Prices in BDT.','দৈনন্দিন কাজের জন্য এককালীন লাইসেন্স। মূল্য টাকায়।')}</p>
      <a href="/tools">{t('Looking for free student tools?','বিনামূল্যে শিক্ষার্থী টুল খুঁজছেন?')}</a>
    </header>
    <form method="get" className="tool-filter">
      <label>{t('Search','খুঁজুন')}<input name="q" defaultValue={f.q}/></label>
      <label>{t('Category','বিভাগ')}<input name="category" defaultValue={f.category}/></label>
      <label>{t('Use case','কাজ')}<input name="useCase" defaultValue={f.useCase}/></label>
      <label>{t('Operating system','অপারেটিং সিস্টেম')}<select name="os" defaultValue={f.os}><option value="">{t('All','সব')}</option>{platforms.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>{t('File type','ফাইলের ধরন')}<input name="format" defaultValue={f.format} placeholder="csv"/></label>
      <label>{t('Min ৳','সর্বনিম্ন ৳')}<input type="number" min="0" step=".01" name="min" defaultValue={f.min}/></label>
      <label>{t('Max ৳','সর্বোচ্চ ৳')}<input type="number" min="0" step=".01" name="max" defaultValue={f.max}/></label>
      <button><SlidersHorizontal aria-hidden size={16}/>{t('Apply','প্রয়োগ')}</button><a href="/store/tools">{t('Reset','মুছুন')}</a>
    </form>
    <Results filters={f}/>
  </section>
}

export function Product({slug}:{slug:string}){
  const t=useCopy()
  const {data,error,refetch}=tools.useAutomationProductQuery(slug,{refetchOnMountOrArgChange:true})
  return <section className="automation"><a href="/store/tools">← {t('Automation tools','অটোমেশন টুল')}</a>
    {error?<p role="alert">{error==='denied'?t('Unavailable. Existing buyers can sign in to view archived tools.','অনুপলব্ধ। আগের ক্রেতারা সাইন ইন করুন।'):t('Could not load tool.','টুল লোড হয়নি।')} <button onClick={refetch}>{t('Retry','আবার চেষ্টা')}</button></p>:
      data?<><title>{`${data.product.title} | LogicMaple`}</title><Preview product={data.product} history={data.history} archived={data.card.state==='archived'}/><Variants tool={data.card.id}/></>:<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>}
  </section>
}

export function Preview({product:p,history,archived=false}:{product:ProductData;history:Detail['history'];archived?:boolean}){
  const t=useCopy()
  const [os,setOs]=useState('')
  const specs=[
    [t('Compatibility','সামঞ্জস্য'),p.systems.join(', ')+' · '+p.compatibility],
    [t('File types','ফাইলের ধরন'),p.formats.join(', ')],
    [t('Prerequisites','প্রয়োজনীয়তা'),p.prerequisites],[t('Permissions and privacy','অনুমতি ও গোপনীয়তা'),p.permissions],
    [t('Licence terms','লাইসেন্সের শর্ত'),p.licence],[t('Updates','আপডেট'),p.updates],
    [t('Support','সহায়তা'),p.supportMonths+' '+t('months','মাস')]
  ]
  return <article>
    <header className="tool-band"><small>{p.category} / {p.useCase} · v{p.version}</small>
      <h1>{p.title}</h1><p>{p.summary}</p>
      <b>{archived?t('Archived · Buyer access','আর্কাইভ · ক্রেতার প্রবেশ'):price(p.priceBdt)+' · '+t('One-time licence','এককালীন লাইসেন্স')}</b>
    </header>
    <div className="tool-grid">{p.screenshots.map((src,i)=><Image unoptimized width={960} height={540} key={i} alt={p.title+' '+t('screenshot','স্ক্রিনশট')+' '+(i+1)} src={src}/>)}</div>
    <label>{t('Check your system','সিস্টেম যাচাই করুন')}<select value={os} onChange={e=>setOs(e.target.value)}><option value="">{t('Choose…','বেছে নিন')}</option>{platforms.map(x=><option key={x}>{x}</option>)}</select></label>
    <p role="status">{os&&(p.systems.includes(os)?t('Supported','সমর্থিত'):t('Unsupported operating system','অসমর্থিত অপারেটিং সিস্টেম'))}</p>
    <dl>{specs.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h2>{t('Worked example','উদাহরণ')}</h2>
    <div className="tool-grid">{[[t('Input','ইনপুট'),p.demoInput],[t('Output','আউটপুট'),p.demoOutput]].map(([k,v])=><div key={k}><b>{k}</b><pre>{v}</pre></div>)}</div>
    <h2>{t('Release history','প্রকাশের ইতিহাস')}</h2>
    {history[0]?.version!==p.version&&<p>{p.version} · {p.changes}</p>}
    {history.map(h=><p key={h.version}><b>{h.version}</b> · {h.published.slice(0,10)} · {h.changes}</p>)}
    <h2>{t('Free tutorials','বিনামূল্যে টিউটোরিয়াল')}</h2>
    {p.tutorials.map((id,i)=><p key={id}><a href={'/tutorials/'+id}>{t('Related tutorial','সম্পর্কিত টিউটোরিয়াল')} {i+1}</a></p>)}
    <a href="/tutorials">{t('Browse tutorials','টিউটোরিয়াল দেখুন')}</a>
  </article>
}
