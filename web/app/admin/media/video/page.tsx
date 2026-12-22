'use client'

import {useRef,useState} from 'react'
import {Brand} from '../../../brand'
import {api,eligibilityHeaders} from '../../../eligibility/client'
import {useSettings} from '../../../store'
import type {Schema} from '../../../articles/model'
import '../../../media/player/video.css'

const upload='/v1/media/video/{id}/upload'
export default function Page(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [status,set]=useState<Schema['VideoStatus']>()
  const [id,identify]=useState('')
  const [busy,lock]=useState(false)
  const [message,say]=useState('')
  const paused=useRef(false)
  const file=useRef<HTMLInputElement>(null)
  async function submit(action:string,form?:FormData){
    lock(true);say('');paused.current=false
    const value=(k:string)=>String(form?.get(k)??'').trim()
    const lines=(k:string)=>value(k).split(/\r?\n/).map(line=>line.trim().split(/\s+/))
    try{
      const source=file.current?.files?.[0]
      const headers=await eligibilityHeaders()
      let row:Schema['VideoStatus']
      if(action==='new'){
        if(!source||source.size>67108864||source.size<12||!source.name.toLowerCase().endsWith('.mp4'))throw Error()
        const result=await api.POST('/v1/media/video',{headers,body:{
          title:value('title'),language:value('language'),product:value('product')||null,
          size:source.size,posterSecond:Number(value('poster')),rightsConfirmed:form?.has('rights')??false,
          captions:lines('captions').map(([start,end,...text])=>({start:Number(start),end:Number(end),text:text.join(' ')})),
          chapters:lines('chapters').map(([second,...title])=>({second:Number(second),title:title.join(' ')}))
        }})
        if(!result.data)throw Error(String(result.response.status))
        row=result.data;identify(row.id);set(row)
      }else{
        const result=action==='retry'?await api.POST('/v1/media/video/{id}/retry',{params:{path:{id}},headers}):
          await api.GET(upload,{params:{path:{id}},cache:'no-store'})
        if(!result.data)throw Error(String(result.response.status))
        row=result.data;set(row)
        if(action!=='resume')return
      }
      if(row.state!=='uploading')return
      if(!source||source.size!==Number(row.size))throw Error()
      while(!paused.current&&row.state==='uploading'){
        const offset=Number(row.offset)
        const chunk=new Uint8Array(await source.slice(offset,offset+524288).arrayBuffer())
        let bytes=''
        for(let i=0;i<chunk.length;i+=8192)bytes+=String.fromCharCode(...chunk.subarray(i,i+8192))
        const result=await api.POST(upload,{headers,params:{path:{id:row.id}},body:{offset,bytes:btoa(bytes)}})
        if(!result.data)throw Error(String(result.response.status))
        row=result.data;set(row)
      }
    }catch(error){
      say(error instanceof Error&&['401','403'].includes(error.message)?t('Access denied','অনুমতি নেই'):
        t('Check the file, fields and connection. Resume an existing upload by ID.','ফাইল, তথ্য ও সংযোগ যাচাই করুন। আইডি দিয়ে আবার শুরু করুন।'))
    }finally{lock(false)}
  }
  return <main className="lm-video"><title>Owned video | LogicMaple</title><Brand/>
    <h1>{t('Owned video','নিজস্ব ভিডিও')}</h1>
    <label>{t('MP4 · up to 64 MiB and 10 minutes','MP4 · সর্বোচ্চ ৬৪ MiB ও ১০ মিনিট')}<input ref={file} type="file" accept="video/mp4" disabled={busy}/></label>
    <label>{t('Upload ID','আপলোড আইডি')}<input value={id} disabled={busy} onChange={e=>{identify(e.target.value);set(undefined)}}/></label>
    <button disabled={!id||busy} onClick={()=>submit('inspect')}>{t('Refresh status','অবস্থা দেখুন')}</button>
    <button disabled={!id||busy} onClick={()=>submit('resume')}>{t('Resume with same file','একই ফাইল দিয়ে চালান')}</button>
    {busy&&<button onClick={()=>paused.current=true}>{t('Pause after chunk','বিরতি')}</button>}
    <p role="status">{message} {status&&status.state+' · '+status.offset+' / '+status.size}</p>
    {status?.state==='failed'&&Number(status.attempts)<3&&<button disabled={busy} onClick={()=>submit('retry')}>{t('Retry encoding','আবার প্রক্রিয়া করুন')}</button>}
    {status?.state==='ready'&&<a href={'/media/player/'+status.id}>{t('Open player','প্লেয়ার খুলুন')}</a>}
    <form onSubmit={e=>{e.preventDefault();void submit('new',new FormData(e.currentTarget))}}>
      <fieldset disabled={busy}><legend>{t('New upload','নতুন আপলোড')}</legend>
        <label>{t('Title','শিরোনাম')}<input required name="title" maxLength={160}/></label>
        <label>{t('Paid product UUID (blank makes it public)','পণ্যের আইডি (ফাঁকা রাখলে সর্বজনীন)')}<input name="product"/></label>
        <label>{t('Language','ভাষা')}<select name="language"><option>en</option><option>bn</option></select></label>
        <label>{t('Poster frame in seconds','পোস্টার ফ্রেম, সেকেন্ড')}<input type="number" required name="poster" min="0" max="599" defaultValue="0"/></label>
        <label>{t('Captions · start second, end second and text per line','ক্যাপশন · শুরুর সেকেন্ড, শেষ সেকেন্ড ও লেখা')}<textarea name="captions" required placeholder="0 3 Welcome"/></label>
        <label>{t('Chapters · second and title per line','অধ্যায় · সেকেন্ড ও শিরোনাম')}<textarea name="chapters" required placeholder="0 Introduction"/></label>
        <label><input type="checkbox" name="rights" required/>{t('I have the rights to publish this video','প্রকাশের অধিকার আমার আছে')}</label>
        <button>{t('Start new upload','নতুন আপলোড শুরু')}</button>
      </fieldset>
    </form>
  </main>
}
