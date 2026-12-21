'use client'

import {useState,useEffect} from 'react'
import {useSettings} from '../../../store'
import {Brand} from '../../../brand'
import {api,eligibilityHeaders} from '../../../eligibility/client'
import {Fields} from '../../../catalogue/fields'
import {blank,type FormSchema,type Model} from '../../../catalogue/field-model'
import type {components} from '../../../api/schema'
import {chapters} from '../../../tools/costs/chapters'
import '../../../catalogue/catalogue.css'
import '../../../tools/costs/costs.css'

type Schema=components['schemas']
const fields:FormSchema={
  country:{label:['Country code','দেশের কোড'],maxLength:2},
  language:{label:['Language','ভাষা'],options:[{label:'English',value:'en'},{label:'বাংলা',value:'bn'}]},
  cycle:{label:['Academic year','শিক্ষাবর্ষ'],type:'number'},scope:{label:['Applicant scope','আবেদনকারীর পরিধি']},
  ...Object.fromEntries(Object.entries(chapters).map(([key,label])=>[key,{label,maxLength:4000}])),
  visa:{label:['Official visa URL','সরকারি ভিসা লিংক'],type:'url'},source:{label:['Official source URL','সরকারি উৎস'],type:'url'},
  checkedOn:{label:['Checked on','যাচাইয়ের তারিখ'],type:'date'},reviewBy:{label:['Review within one year','এক বছরের মধ্যে পর্যালোচনা'],type:'date'},
  exceptions:{label:['Nationality exception','জাতীয়তাভিত্তিক ব্যতিক্রম'],many:true,schema:{
    nationality:{label:['Citizenship code','নাগরিকত্বের কোড'],maxLength:2},
    note:{label:['Exception','ব্যতিক্রম'],maxLength:2000},source:{label:['Exception source','ব্যতিক্রমের উৎস'],type:'url'}
  }}
}
const path='/v1/admissions/admin/guides'
export default function Page(){
  const bn=useSettings().language==='bn'
  const t=(en:string,b:string)=>bn?b:en
  const [list,set]=useState<Schema['GuidePage'][]>()
  const [revision,edit]=useState<Schema['GuideRevision']>()
  const [model,change]=useState<Model>(()=>blank(fields))
  const [refresh,load]=useState(0)
  const [status,report]=useState(0)
  const [notice,say]=useState('')
  const [busy,lock]=useState(false)
  const [q,search]=useState('')
  const [page,go]=useState(0)
  useEffect(()=>{
    let live=true
    async function get(){
      const access=await api.GET('/v1/admissions/admin/access')
      if(!access.data?.publish){if(live)report(access.data?403:access.response.status);return}
      const {data,response}=await api.GET(path)
      if(live){report(response.status);set(data)}
    }
    get().catch(()=>{if(live)report(503)})
    return ()=>{live=false}
  },[refresh])
  function select(r?:Schema['GuideRevision']){
    edit(r);change(r?r.guide as unknown as Model:blank(fields))
  }
  async function save(archived:boolean){
    const guide=model as unknown as Schema['StudyGuide']
    if(revision&&(guide.country!==revision.guide.country||guide.language!==revision.guide.language)){
      say(t('Start a new guide to change country or language.','দেশ বা ভাষা বদলাতে নতুন নির্দেশিকা শুরু করুন।'));return
    }
    if(!confirm((archived?t('Archive','আর্কাইভ'):t('Publish','প্রকাশ'))+' '+guide.country+' · '+guide.language+'?'))return
    lock(true)
    try{
      const res=await api.POST(path,{headers:await eligibilityHeaders(),body:{guide,revision:revision?.revision??0,archived}})
      if(!res.response.ok)throw Error()
      say(t('Revision saved','সংস্করণ সংরক্ষিত'));select();load(n=>n+1)
    }catch{say(t('Check dates, codes and HTTPS links, or reload the latest revision.','তারিখ, কোড ও HTTPS লিংক যাচাই করুন বা আবার লোড করুন।'))}finally{lock(false)}
  }
  const filtered=list?.filter(({entry})=>(entry.guide.country+' '+entry.guide.scope).toLowerCase().includes(q.toLowerCase()))??[]
  return <main className="wrap catalogue costs">
    <title>Guides and rates | LogicMaple</title>
    <nav className="cat-nav"><Brand/><a href="/admin/admissions/programmes">{t('Programmes','প্রোগ্রাম')}</a></nav>
    <h1>{t('Guides and rates','নির্দেশিকা ও বিনিময় হার')}</h1>
    {status===403?<p role="alert">{t('Publisher access required','প্রকাশের অনুমতি প্রয়োজন')}</p>:!status?<p>{t('Loading…','লোড হচ্ছে…')}</p>:
      !list?<button onClick={()=>load(n=>n+1)}>{t('Retry','আবার চেষ্টা')}</button>:<>
        <p role="status">{notice}</p>
        <details><summary>{t('Import permitted exchange rates','অনুমোদিত বিনিময় হার আমদানি')}</summary>
          <form onSubmit={async e=>{
            e.preventDefault()
            const form=e.currentTarget
            lock(true)
            try{
              const quotes=JSON.parse(String(new FormData(form).get('quotes')))
              if(!Array.isArray(quotes)||quotes.some(x=>!/(Z|[+-]\d\d:\d\d)$/.test(x.observed)))throw Error()
              const res=await api.POST('/v1/admissions/admin/rates',{headers:await eligibilityHeaders(),body:{quotes,permitted:true}})
              if(!res.response.ok)throw Error()
              say(t('Rates imported','হার আমদানি হয়েছে')+' · '+res.data);form.reset()
            }catch{say(t('Check the JSON, permissions, timestamp and duplicate rates.','JSON, অনুমতি, সময় ও সদৃশ হার যাচাই করুন।'))}finally{lock(false)}
          }}>
            <p>{t('Paste a JSON array. Each rate is counter units per base unit. Use ISO timestamps with offsets.',
              'JSON অ্যারে দিন। হার প্রতি একক মূল মুদ্রার বিপরীতে। অফসেটসহ ISO সময় দিন।')}</p>
            <label>JSON · base, counter, rate, observed, source, licence<textarea name="quotes" rows={6} required/></label>
            <label className="cat-checkbox"><input type="checkbox" required/>{t('I verified permission to publish these rates','হার প্রকাশের অনুমতি যাচাই করেছি')}</label>
            <button disabled={busy}>{t('Import rates','হার আমদানি')}</button>
          </form>
        </details>
        <h2>{t('Country guides','দেশের নির্দেশিকা')}</h2>
        <label>{t('Search country code or scope','দেশের কোড বা পরিধি খুঁজুন')}<input value={q} onChange={e=>{search(e.target.value);go(0)}}/></label>
        {!filtered.length&&<p>{t('No matching guides','কোনো নির্দেশিকা নেই')}</p>}
        {filtered.slice(page*10,page*10+10).map(({entry:r,outdated})=><p key={r.guide.country+r.guide.language}>
          <a href="#edit" onClick={()=>select(r)}>{r.guide.country} · {r.guide.language} · {r.guide.cycle} · v{r.revision}</a>
          {r.archived&&t(' Archived',' আর্কাইভ')}{outdated&&t(' Outdated',' পুরোনো')}</p>)}
        <div className="cat-buttons">{page>0&&<button onClick={()=>go(page-1)}>{t('Previous','আগে')}</button>}
          {(page+1)*10<filtered.length&&<button onClick={()=>go(page+1)}>{t('Next','পরে')}</button>}
          <button onClick={()=>select()}>{t('New guide','নতুন নির্দেশিকা')}</button></div>
        <form id="edit" onSubmit={e=>{e.preventDefault();save(false)}}>
          <Fields schema={fields} model={model} bn={bn} onChange={change}/>
          <details><summary>{t('Preview chapters','অধ্যায় দেখুন')}</summary>
            {Object.entries(chapters).map(([key,label])=><article key={key}><h2>{label[bn?1:0]}</h2><p>{String(model[key]??'')}</p></article>)}
          </details>
          <div className="cat-buttons"><button disabled={busy}>{revision?.archived?t('Restore','ফিরিয়ে আনুন'):t('Publish guide','নির্দেশিকা প্রকাশ')}</button>
          {revision&&!revision.archived&&<button type="button" disabled={busy} onClick={()=>save(true)}>{t('Archive','আর্কাইভ')}</button>}</div>
        </form>
      </>}
  </main>
}
