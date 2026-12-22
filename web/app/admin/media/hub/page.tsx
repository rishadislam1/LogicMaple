'use client'
import {useEffect,useState} from 'react'
import {Brand} from '../../../brand'
import {api,eligibilityHeaders} from '../../../eligibility/client'
import {useSettings} from '../../../store'
import type {Schema} from '../../../articles/model'
import '../../../videos/hub.css'

const endpoint='/v1/videos/cms'
type Catalogue=Schema['HubCatalogue']
export default function VideoEditor(){
  const bn=useSettings().language==='bn'
  const t=(a:string,b:string)=>bn?b:a
  const [workspace,set]=useState<Schema['HubWorkspace']>()
  const [status,say]=useState('')
  const [busy,lock]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    api.GET(endpoint,{cache:'no-store',signal:controller.signal}).then(r=>{
      if(!controller.signal.aborted){
        if(r.data)set(r.data)
        else say([401,403].includes(r.response.status)?'denied':'error')
      }
    }).catch(()=>{if(!controller.signal.aborted)say('error')})
    return ()=>controller.abort()
  },[])
  const title=t('Video editor','ভিডিও সম্পাদনা')
  if(!workspace)return <main className="hub30"><h1>{title}</h1><p role="status">{status==='denied'?t('Editor access required','সম্পাদকের অনুমতি প্রয়োজন'):status?t('Unavailable','অনুপলব্ধ'):t('Loading…','লোড হচ্ছে…')}</p>
    {status&&<a href="/admin">{t('Back to admin','ফিরে যান')}</a>}</main>
  const {edition,reports}=workspace
  const {videos,channels,playlists}=edition.catalogue
  function edit(change:(c:Catalogue)=>void){
    if(!workspace||busy)return
    const draft=structuredClone(workspace)
    change(draft.edition.catalogue)
    set(draft);say('')
  }
  async function save(){
    lock(true)
    try{
      const r=await api.POST(endpoint,{body:edition,headers:await eligibilityHeaders()})
      if(r.data){set({edition:r.data,reports});say(t('Saved','সংরক্ষিত'))}
      else say(r.response.status===409?t('Newer revision available. Reload before editing.','নতুন সংস্করণ এসেছে। আবার খুলুন।'):t('Check required fields, IDs and sources.','সব তথ্য ও উৎস যাচাই করুন।'))
    }catch{say(t('Save failed. Retry.','আবার চেষ্টা করুন।'))}finally{lock(false)}
  }
  function order(i:number,items:(c:Catalogue)=>unknown[],remove=true){
    const move=(to:number)=>edit(c=>{
      const rows=items(c)
      const [row]=rows.splice(i,1)
      if(to>=0)rows.splice(to,0,row)
    })
    return <div className="hub-tools">
      <button disabled={!i} onClick={()=>move(i-1)}>{t('Move up','উপরে')}</button>
      <button disabled={i+1===items(edition.catalogue).length} onClick={()=>move(i+1)}>{t('Move down','নিচে')}</button>
      {remove&&<button onClick={()=>move(-1)}>{t('Remove','সরান')}</button>}</div>
  }
  const field=(name:string,value:string,update:(c:Catalogue,v:string)=>void,type='text')=>
    <label key={name}>{name}<input type={type} value={value} onChange={e=>edit(c=>update(c,e.target.value))}/></label>
  const flag=(value:boolean,update:(c:Catalogue)=>void,label=t('Visible','দৃশ্যমান'))=>
    <label><input type="checkbox" checked={value} onChange={()=>edit(update)}/>{label}</label>
  const name=t('Name','নাম')
  return <main className="hub30"><title>{title}</title><Brand/><header><h1>{title}</h1><a href="/videos">{t('Browse videos','ভিডিও দেখুন')}</a></header>
    <h2>{t('Channels','চ্যানেল')}</h2>
    {channels.map((ch,i)=><details key={ch.id}><summary>{ch.name||name}</summary>
      {field(name,ch.name,(c,v)=>c.channels[i].name=v)}
      {flag(ch.visible,c=>c.channels[i].visible=!ch.visible)}
      {order(i,c=>c.channels,!videos.some(v=>v.channel===ch.id))}</details>)}
    <button onClick={()=>edit(c=>c.channels.push({id:crypto.randomUUID(),name:'',visible:false}))}>{t('Add channel','চ্যানেল যোগ করুন')}</button>
    <h2>{t('Videos','ভিডিও')}</h2>
    <p>{t('Use public media IDs. Choose one source and confirm rights before publishing.','সর্বজনীন মিডিয়া আইডি দিন। একটি উৎস ও স্বত্ব নিশ্চিত করুন।')}</p>
    {videos.map((v,i)=><details key={v.id}><summary>{v.title||t('New video','নতুন ভিডিও')} · {v.released}</summary>
      <label>{t('Channel','চ্যানেল')}<select value={v.channel} onChange={e=>edit(c=>c.videos[i].channel=e.target.value)}>
        {channels.map(ch=><option value={ch.id} key={ch.id}>{ch.name}</option>)}</select></label>
      {field(t('Title','শিরোনাম'),v.title,(c,s)=>c.videos[i].title=s)}
      {field(t('Category','বিভাগ'),v.category,(c,s)=>c.videos[i].category=s)}
      {field(t('Topic','বিষয়'),v.topic,(c,s)=>c.videos[i].topic=s)}
      {field(t('Seconds','সেকেন্ড'),String(v.seconds),(c,s)=>c.videos[i].seconds=Number(s),'number')}
      {field(t('Release (UTC)','প্রকাশ (UTC)'),v.released,(c,s)=>c.videos[i].released=s,'date')}
      {field(t('Poster ID','ছবির আইডি'),v.poster,(c,s)=>c.videos[i].poster=s)}
      {field('YouTube ID',v.youtube??'',(c,s)=>{c.videos[i].youtube=s||null;c.videos[i].asset=null;c.videos[i].stream=null})}
      {field('MP4 ID',v.asset??'',(c,s)=>{c.videos[i].asset=s||null;c.videos[i].youtube=null;c.videos[i].stream=null})}
      {field(t('Public HLS video ID','সর্বজনীন HLS ভিডিও আইডি'),v.stream??'',(c,s)=>{c.videos[i].stream=s||null;c.videos[i].asset=null;c.videos[i].youtube=null})}
      <a href="/admin/media/video" target="_blank" rel="noopener">{t('Upload owned video','নিজস্ব ভিডিও আপলোড করুন')} ↗</a>
      {flag(v.visible,c=>c.videos[i].visible=!v.visible)}
      {flag(v.rights,c=>c.videos[i].rights=!v.rights,t('Rights confirmed','স্বত্ব নিশ্চিত'))}
      {flag(v.broken,c=>c.videos[i].broken=!v.broken,t('Broken link','অকার্যকর লিংক'))}
      {order(i,c=>c.videos,!playlists.some(p=>p.videos.includes(v.id)))}</details>)}
    <button disabled={!channels.length} onClick={()=>edit(c=>c.videos.push({id:crypto.randomUUID(),channel:channels[0].id,title:'',category:'',topic:'',seconds:1,released:new Date().toISOString().slice(0,10),poster:'',youtube:null,asset:null,stream:null,visible:false,rights:false,broken:false}))}>{t('Add video','ভিডিও যোগ করুন')}</button>
    <h2>{t('Playlists','প্লেলিস্ট')}</h2>
    {playlists.map((p,i)=><details key={p.id}><summary>{p.name||name}</summary>
      {field(name,p.name,(c,s)=>c.playlists[i].name=s)}
      {flag(p.visible,c=>c.playlists[i].visible=!p.visible)}
      {order(i,c=>c.playlists)}
      <ol>{p.videos.map((id,j)=><li key={id}>{videos.find(v=>v.id===id)?.title}{order(j,c=>c.playlists[i].videos)}</li>)}</ol>
      <label>{t('Append video','ভিডিও যোগ করুন')}<select value="" onChange={e=>edit(c=>c.playlists[i].videos.push(e.target.value))}><option disabled value="">—</option>
        {videos.filter(v=>!p.videos.includes(v.id)).map(v=><option key={v.id} value={v.id}>{v.title}</option>)}</select></label></details>)}
    <button onClick={()=>edit(c=>c.playlists.push({id:crypto.randomUUID(),name:'',visible:false,videos:[]}))}>{t('Add playlist','প্লেলিস্ট যোগ করুন')}</button>
    <div className="hub-tools"><button disabled={busy} onClick={save}>{t('Save catalogue','সংরক্ষণ করুন')}</button><p role="status">{status}</p></div>
    <h2>{t('Recent reports','সাম্প্রতিক প্রতিবেদন')} ({reports.length})</h2>
    {reports.map((r,i)=><p key={i}>{videos.find(v=>v.id===r.video)?.title??r.video} · {r.reason} · {r.created}</p>)}
  </main>
}
