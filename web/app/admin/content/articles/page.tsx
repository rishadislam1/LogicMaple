'use client'

import {useCallback,useEffect,useState} from 'react'
import {Brand} from '../../../brand'
import {useSettings} from '../../../store'
import {api,eligibilityHeaders} from '../../../eligibility/client'
import {blank,block,cms,kinds,type Content,type Edition,type Schema} from '../../../articles/model'
import {Reading} from '../../../articles/reading'
import '../../../catalogue/catalogue.css'
import '../../../articles/articles.css'

export default function Page(){
  const bn=useSettings().language==='bn'
  const t=useCallback((en:string,local:string)=>bn?local:en,[bn])
  const [access,permit]=useState<Schema['EditorialAccess']>()
  const [status,set]=useState(0)
  const [query,find]=useState({q:'',page:0})
  const [list,show]=useState<Schema['ArticlePage']>()
  const [head,select]=useState<Edition>()
  const [content,change]=useState<Content>(blank)
  const [translation,link]=useState<string|null>(null)
  const [dirty,mark]=useState(false)
  const [busy,lock]=useState(false)
  const [blocked,stop]=useState(false)
  const [message,say]=useState('')
  const [when,time]=useState('')
  const [previous,inspect]=useState<Edition>()
  const [kind,choose]=useState('paragraph')
  const [refresh,reload]=useState(0)
  useEffect(()=>{
    let live=true
    async function load(){
      const a=await api.GET('/v1/articles/cms/access')
      if(!live)return
      permit(a.data)
      if(!a.data){set(a.response.status);return}
      const r=await api.GET(cms,{params:{query}})
      if(live){show(r.data);set(r.response.status)}
    }
    load().catch(()=>{if(live)set(503)})
    return ()=>{live=false}
  },[query,refresh])
  function replace(row?:Edition,source?:Edition){
    select(row);change(row?.content??(source?{...source.content,language:source.content.language==='en'?'bn':'en',slug:''}:blank()))
    link(source?.id??null);inspect(undefined);mark(false);stop(false);say('');time('')
  }
  function discard(){return !dirty||confirm(t('Discard unsaved text?','অসংরক্ষিত লেখা বাদ দেবেন?'))}
  async function open(id:string,revision?:number){
    if(!revision&&!discard())return
    lock(true)
    try{
      const r=await api.GET('/v1/articles/cms/{id}',{params:{path:{id},query:{revision}}})
      if(!r.data)throw Error()
      if(revision)inspect(r.data)
      else replace(r.data)
    }catch{say(t('Cannot open revision. Retry.','সংস্করণ খোলা যায়নি। আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function update(patch:Partial<Content>){
    change({...content,...patch,readMinutes:undefined});mark(true);inspect(undefined)
  }
  const save=useCallback(async(action:string)=>{
    if(busy||blocked)return
    if(['publish','schedule','unpublish','rollback'].includes(action)&&!confirm(t('Confirm action','নিশ্চিত করুন')+' · '+action+' · '+content.title))return
    lock(true)
    try{
      const r=await api.POST(cms,{headers:await eligibilityHeaders(),body:{action,id:head?.id??null,expected:head?.revision??0,
        content:action==='draft'?content:null,translationOf:translation,release:action==='schedule'?new Date(when).toISOString():null,
        restore:action==='rollback'?previous?.revision??null:null}})
      if(!r.data){
        stop(true)
        say(r.response.status===409?t('Conflict. Local text retained. Copy changes before reloading. Check slug and translation uniqueness.',
          'সংঘাত। স্থানীয় লেখা রাখা হয়েছে। পুনরায় লোডের আগে কপি করুন। স্লাগ ও অনুবাদ যাচাই করুন।'):
          t('Save stopped. Check required fields, plain text, links, schedule and permissions.','সংরক্ষণ বন্ধ। তথ্য, লিংক, সময় ও অনুমতি যাচাই করুন।'))
        return
      }
      select(r.data);change(r.data.content);link(null);inspect(undefined);mark(false);reload(n=>n+1)
      say(t('Saved revision','সংরক্ষিত সংস্করণ')+' '+r.data.revision+' · '+r.data.action)
    }catch{stop(true);say(t('Save interrupted. Local text retained.','সংরক্ষণ ব্যর্থ। স্থানীয় লেখা রাখা হয়েছে।'))}
    finally{lock(false)}
  },[busy,blocked,head,content,previous,translation,when,t])
  useEffect(()=>{
    if(!dirty||busy||blocked)return
    const timer=setTimeout(()=>void save('draft'),1500)
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>{clearTimeout(timer);window.removeEventListener('beforeunload',warn)}
  },[dirty,busy,blocked,save])
  function field(name:'title'|'slug'|'summary'|'topic'|'tags'|'series',label:string){
    return <label>{label}<input value={content[name]} onChange={e=>update({[name]:e.target.value})}/></label>
  }
  const canAct=head&&!dirty&&!blocked
  const blocks=content.blocks
  return <main className="wrap catalogue articles desk">
    <title>Article editor | LogicMaple</title>
    <nav className="cat-nav"><Brand/><a href="/articles">{t('Articles','প্রবন্ধ')}</a></nav>
    <h1>{t('Article editor','প্রবন্ধ সম্পাদনা')}</h1>
    {!status?<p>{t('Loading…','লোড হচ্ছে…')}</p>:status===401||status===403?<p role="alert">{t('Editorial access required','সম্পাদনার অনুমতি প্রয়োজন')}</p>:
      !access?<button onClick={()=>reload(n=>n+1)}>{t('Retry','আবার চেষ্টা')}</button>:<>
      <form className="cat-search" onSubmit={e=>{e.preventDefault();find({q:String(new FormData(e.currentTarget).get('q')),page:0})}}>
        <label>{t('Find articles','প্রবন্ধ খুঁজুন')}<input name="q" maxLength={150}/></label><button>{t('Search','খুঁজুন')}</button>
      </form>
      {!list?<button onClick={()=>reload(n=>n+1)}>{t('Retry','আবার চেষ্টা')}</button>:!list.items.length?<p>{t('No articles found','প্রবন্ধ নেই')}</p>:
        list.items.map(a=><p key={a.id}><button disabled={busy} onClick={()=>open(a.id)}>{a.title||t('Untitled','শিরোনামহীন')} · {a.language} · {a.action} · v{a.revision}</button></p>)}
      <div className="cat-buttons">
        {query.page>0&&<button onClick={()=>find({...query,page:query.page-1})}>{t('Previous','আগে')}</button>}
        {list?.more&&<button onClick={()=>find({...query,page:query.page+1})}>{t('Next','পরে')}</button>}
        <button disabled={busy} onClick={()=>{if(discard())replace()}}>{t('New article','নতুন প্রবন্ধ')}</button>
        {canAct&&<button disabled={busy} onClick={()=>replace(undefined,head)}>{t('Create translation','অনুবাদ তৈরি')}</button>}
      </div>
      <p role="status">{busy?t('Working…','কাজ চলছে…'):message}</p>
      {blocked&&<div className="cat-buttons">
        <button onClick={()=>stop(false)}>{t('Resume editing','সম্পাদনা চালান')}</button>
        {head&&<button onClick={()=>open(head.id)}>{t('Reload latest','সর্বশেষ সংস্করণ')}</button>}
        <button onClick={()=>{select(undefined);link(null);stop(false);mark(true);inspect(undefined)}}>{t('Save as separate draft','আলাদা খসড়া করুন')}</button>
      </div>}
      <fieldset disabled={busy}><legend>{head?'v'+head.revision+' · '+head.action+' '+(head.release??''):t('Draft','খসড়া')}</legend>
        <p>{t('Plain text only. Drafts autosave after a pause. Use lowercase slugs with hyphens.','সাধারণ লেখা দিন। বিরতির পর খসড়া সংরক্ষিত হবে। স্লাগে ছোট অক্ষর ও হাইফেন ব্যবহার করুন।')}</p>
        <div className="article-fields">
          {field('title',t('Title','শিরোনাম'))}{field('slug',t('Slug','স্লাগ'))}
          <label>{t('Language','ভাষা')}<select disabled={!!head||!!translation} value={content.language} onChange={e=>update({language:e.target.value})}>
            <option value="en">English</option><option value="bn">বাংলা</option></select></label>
          {field('summary',t('Summary and SEO description','সারাংশ ও SEO বিবরণ'))}
          <label>{t('Author','লেখক')}<input value={content.author.name} onChange={e=>update({author:{...content.author,name:e.target.value}})}/></label>
          <label>{t('Author bio','লেখকের পরিচয়')}<textarea value={content.author.bio} onChange={e=>update({author:{...content.author,bio:e.target.value}})}/></label>
          {field('topic',t('Topic','বিষয়'))}{field('tags',t('Tags, comma separated','কমা দিয়ে ট্যাগ'))}{field('series',t('Series','সিরিজ'))}
        </div>
        {blocks.map((b,i)=>{
          const patch=(p:Partial<typeof b>)=>update({blocks:blocks.map((x,j)=>j===i?{...x,...p}:x)})
          return <fieldset key={i}><legend>{t(...kinds[b.kind])} {i+1}</legend>
            {['math','table'].includes(b.kind)&&<label>{t('Accessible description or caption','বিবরণ বা ক্যাপশন')}<input value={b.label??''} onChange={e=>patch({label:e.target.value})}/></label>}
            <label>{b.kind==='table'?t('Header then rows, separate cells with |','শিরোনাম ও সারি, ঘরের মাঝে | দিন'):t('Text','লেখা')}
              <textarea value={b.text} onChange={e=>patch({text:e.target.value})}/></label>
            {['citation','related'].includes(b.kind)&&<label>HTTPS URL<input type="url" value={b.url??''} onChange={e=>patch({url:e.target.value||null})}/></label>}
            <div className="cat-buttons">{i>0&&<button onClick={()=>{const next=[...blocks];next.splice(i,1);next.splice(i-1,0,b);update({blocks:next})}}>{t('Move up','উপরে')}</button>}
              <button onClick={()=>update({blocks:blocks.filter((_,j)=>i!==j)})}>{t('Remove','সরান')}</button></div>
          </fieldset>
        })}
        <label>{t('Block type','ব্লকের ধরন')}<select value={kind} onChange={e=>choose(e.target.value)}>
          {Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}</select></label>
        <div className="cat-buttons">
          <button disabled={blocks.length>=100} onClick={()=>update({blocks:[...blocks,block(kind)]})}>{t('Add block','ব্লক যোগ করুন')}</button>
          <button disabled={!dirty||blocked} onClick={()=>save('draft')}>{t('Save draft','খসড়া সংরক্ষণ')}</button>
          {canAct&&<button onClick={()=>save('review')}>{t('Submit for review','পর্যালোচনায় পাঠান')}</button>}
        </div>
        {canAct&&!previous&&access.publish&&<>
          {head.action==='review'&&<>
            <label>{t('Release in local time','স্থানীয় সময়ে প্রকাশ')}<input type="datetime-local" value={when} onChange={e=>time(e.target.value)}/></label>
            <div className="cat-buttons"><button disabled={!when} onClick={()=>save('schedule')}>{t('Schedule','সময় নির্ধারণ')}</button>
              <button onClick={()=>save('publish')}>{t('Publish now','এখন প্রকাশ')}</button></div></>}
          <button onClick={()=>save('unpublish')}>{t('Unpublish and cancel release','প্রকাশ বাতিল')}</button>
        </>}
        {canAct&&Number(head.revision)>1&&<div className="cat-buttons">
          <label>{t('Inspect revision','সংস্করণ দেখুন')}<select value={previous?.revision??head.revision} onChange={e=>{
            const n=Number(e.target.value);if(n===Number(head.revision))inspect(undefined);else open(head.id,n)
          }}>{Array.from({length:Number(head.revision)},(_,i)=><option key={i} value={i+1}>v{i+1}</option>)}</select></label>
          {previous&&<button onClick={async()=>{await save('rollback')}}>{t('Restore as draft','খসড়া হিসেবে ফেরান')}</button>}
        </div>}
      </fieldset>
      <h2>{t('Preview','পূর্বরূপ')} {previous&&'v'+previous.revision}</h2>
      <Reading content={previous?.content??content} preview/>
    </>}
  </main>
}
