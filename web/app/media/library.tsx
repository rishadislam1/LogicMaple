'use client'

import { useEffect, useState } from 'react'
import { FileText, FolderOpen, UploadCloud } from 'lucide-react'
import { Brand } from '../brand'
import { useSettings } from '../store'
import type { components } from '../api/schema'
import { api, download, retrieve, ticket } from './access'
import './library.css'

type Item = components['schemas']['Item']
type Page = components['schemas']['AssetPage']
const labels:Record<string,string[]> = {
  public:['Public media','প্রকাশ্য মিডিয়া'],document:['My documents','আমার নথি'],
  client:['Client attachments','প্রকল্পের ফাইল'],paid:['Paid assets','কেনা ফাইল'],release:['Software releases','সফটওয়্যার'],
  quarantine:['Quarantined','পরীক্ষাধীন'],ready:['Ready','প্রস্তুত'],rejected:['Rejected','বাতিল']
}

function Preview({item}:{item:Item}) {
  const [src,show] = useState('')
  useEffect(()=>{
    let active = true
    let url = ''
    ticket(item.id,'thumb').then(retrieve).then(r=>r.blob()).then(blob=>{
      if (active && blob.type === 'image/jpeg') {
        url = URL.createObjectURL(blob)
        show(url)
      }
    }).catch(()=>{ if(active) show('') })
    return ()=>{ active=false; if(url) URL.revokeObjectURL(url) }
  },[item.id])
  return src ? <img alt={item.metadata.alt} src={src}/> : <FileText aria-hidden/>
}

function upload(form:FormData, csrf:string, progress:(n:number)=>void) {
  return new Promise<number>((resolve,reject)=>{
    const xhr = new XMLHttpRequest()
    xhr.open('POST','/api/v1/media/upload')
    xhr.setRequestHeader('X-CSRF',csrf)
    xhr.upload.onprogress = e=>{if(e.lengthComputable) progress(Math.round(e.loaded/e.total*100))}
    xhr.timeout = 120000
    xhr.onerror = xhr.ontimeout = xhr.onabort = ()=>reject(Error())
    xhr.onload = ()=>resolve(xhr.status)
    xhr.send(form)
  })
}

export default function Library({admin=false}:{admin?:boolean}) {
  const bn = useSettings().language==='bn'
  const t = (en:string,local:string)=>bn?local:en
  const label = (value:string)=>labels[value]?.[bn?1:0] ?? value
  const [kind,choose] = useState(admin?'public':'document')
  const [filter,setFilter] = useState({query:'',scope:'',page:0})
  const [data,setData] = useState<Page>()
  const [error,fail] = useState(0)
  const [message,say] = useState('')
  const [editing,edit] = useState<Item|null>()
  const [now,tick] = useState(()=>Date.now())
  useEffect(()=>{
    const timer = setInterval(()=>tick(Date.now()),10000)
    return ()=>clearInterval(timer)
  },[])
  const [busy,wait] = useState(false)
  const [progress,track] = useState(0)
  const scoped = !['public','document'].includes(kind)
  const title = admin?t('Media library','মিডিয়া লাইব্রেরি'):t('My files','আমার ফাইল')
  useEffect(()=>{
    if (!filter.scope && !['public','document'].includes(kind)) return
    let current = true
    api.GET('/v1/media',{params:{query:{...filter,kind,scope:filter.scope||undefined}},cache:'no-store'}).then(({data,response})=>{
      if (!current) return
      if (!data) fail(response.status)
      else { tick(Date.now()); setData(data) }
    }).catch(()=>{if(current) fail(503)})
    return ()=>{current=false}
  },[filter,kind])
  function refresh(next=filter) {
    setData(undefined)
    fail(0)
    edit(undefined)
    setFilter({...next})
  }

  async function perform(action:string,item?:Item, form?:FormData) {
    if(busy || (action==='delete' && !confirm(t('Delete permanently?','চিরতরে মুছবেন?')+' '+item?.name))) return
    wait(true)
    track(0)
    say('')
    try {
      if (action==='download' && item) { await download(await ticket(item.id,'original')); return }
      if (action==='copy' && item) {
        const token = await ticket(item.id,'original')
        await navigator.clipboard.writeText(location.origin+'/media/open#'+token)
        say(t('Link copied. Valid for two minutes.','লিংক কপি হয়েছে। মেয়াদ দুই মিনিট।'))
        return
      }
      const {data} = await api.GET('/v1/auth/csrf')
      if(!data) throw Error()
      const headers = {'X-CSRF':data.token}
      const params = {path:{id:item?.id ?? ''}}
      let status = 0
      if(action==='delete') status = (await api.DELETE('/v1/media/{id}',{params,headers})).response.status
      else if(action==='scan') status = (await api.POST('/v1/media/{id}/scan',{params,headers})).response.status
      else if(form) {
        const field = (key:string)=>String(form.get(key)??'').trim()
        const body = {folder:field('folder'),tags:field('tags'),alt:field('alt'),credit:field('credit'),
          expires:field('expires')?new Date(field('expires')+'T23:59:59Z').toISOString():null}
        if(item) status = (await api.PUT('/v1/media/{id}',{params,headers,body})).response.status
        else {
          const file = form.get('file')
          if(!(file instanceof File) || !file.size || file.size>12*1024*1024) {
            say(t('Choose a non-empty file up to 12 MiB.','১২ MiB পর্যন্ত ফাইল দিন।'))
            return
          }
          const payload = new FormData()
          payload.set('file',file)
          payload.set('metadata',JSON.stringify(body))
          payload.set('kind',kind)
          payload.set('scope',filter.scope)
          status = await upload(payload,data.token,track)
        }
      }
      const messages:Record<number,string> = {
        202:t('Quarantined. Retry when scanning is available.','পরীক্ষাধীন। পরে আবার স্ক্যান করুন।'),
        409:t('File is in use or has changed.','ফাইল ব্যবহৃত বা পরিবর্তিত হয়েছে।'),
        422:t('File rejected during scanning.','স্ক্যানে ফাইল বাতিল হয়েছে।'),
        400:t('Check file format, metadata and expiry.','ফাইলের ধরন, তথ্য ও মেয়াদ যাচাই করুন।'),
        403:t('Access denied','অনুমতি নেই'),429:t('Too many requests. Try later.','পরে চেষ্টা করুন।')
      }
      say(messages[status] ?? (status>=200 && status<300?t('Saved','সংরক্ষিত'):t('Request failed','অনুরোধ ব্যর্থ')))
      if(status===422 || (status>=200 && status<300)) refresh()
    } catch { say(t('Unavailable. Check access and try again.','অনুমতি যাচাই করে আবার চেষ্টা করুন।')) }
    finally {wait(false)}
  }
  const content = <div className="files wrap">
    <title>{title+' | LogicMaple'}</title>
    {admin && <div className="fileBrand"><Brand/><a href="/admin">{t('Administration','প্রশাসন')} ↗</a></div>}
    <div className="fileHead"><h1>{title}</h1>
      {data?.upload && <button disabled={busy} onClick={()=>{edit(null);say('')}}><UploadCloud size={18} aria-hidden/>{t('Upload','আপলোড')}</button>}
    </div>
    <div className="fileTabs">{(admin?['public','paid','release','client']:['document','client','paid','release']).map(key=>
      <button key={key} disabled={busy} aria-pressed={kind===key} onClick={()=>{
        choose(key);say('');refresh({scope:'',query:'',page:0})
      }}>{label(key)}</button>)}</div>
    <form key={kind} className="fileSearch" onSubmit={e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      say('')
      refresh({scope:String(f.get('scope')??'').trim(),query:String(f.get('query')??''),page:0})
    }}>
      {scoped && <label>{kind==='client'?t('Project ID','প্রকল্প আইডি'):t('Product ID','পণ্য আইডি')}
        <input name="scope" required placeholder="UUID"/></label>}
      <label>{t('Name, folder or tag','নাম, ফোল্ডার বা ট্যাগ')}<input type="search" name="query" maxLength={120}/></label>
      <button disabled={busy}>{t('Search','খুঁজুন')}</button>
    </form>
    <div role="status">{message || (busy?t('Working…','অপেক্ষা করুন…'):'')}</div>
    {editing!==undefined && <form className="fileEdit" key={editing?.id??'new'} onSubmit={e=>{
      e.preventDefault()
      void perform('save',editing??undefined,new FormData(e.currentTarget))
    }}>
      <h2>{editing?.name??label(kind)}</h2>
      {!editing && <label>{kind==='release'?'ZIP · 12 MiB':'PNG, JPEG, PDF, MP4 · 12 MiB'}
        <input type="file" required name="file" accept={kind==='release'?'.zip':'.png,.jpg,.jpeg,.pdf,.mp4'}/></label>}
      <label>{t('Folder','ফোল্ডার')}<input name="folder" required maxLength={80} defaultValue={editing?.metadata.folder??'Files'}/></label>
      <label>{t('Tags','ট্যাগ')}<input name="tags" maxLength={200} defaultValue={editing?.metadata.tags}/></label>
      <label>{t('Alt text','বিকল্প লেখা')}<input name="alt" maxLength={300} defaultValue={editing?.metadata.alt}/></label>
      <label>{t('Attribution','স্বীকৃতি')}<input name="credit" maxLength={200} required={kind==='public'} defaultValue={editing?.metadata.credit}/></label>
      <label>{t('Rights expiry · UTC','মেয়াদ · UTC')}<input type="date" name="expires" defaultValue={editing?.metadata.expires?.slice(0,10)}/></label>
      {kind==='public' && <p>{t('Public after scanning. Images require alt text.','স্ক্যানের পরে প্রকাশিত হবে। ছবির বিকল্প লেখা দিন।')}</p>}
      {busy && !editing && <progress aria-label={t('Upload','আপলোড')} max={100} value={progress}/>}
      <div><button disabled={busy}>{t('Save','সংরক্ষণ')}</button>
        <button type="button" disabled={busy} onClick={()=>edit(undefined)}>{t('Cancel','বাতিল')}</button></div>
    </form>}
    {error ? <p role="alert">{error===401?<a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a>:
      error===403?t('Access denied','অনুমতি নেই'):<button onClick={()=>refresh()}>{t('Retry','আবার চেষ্টা')}</button>}</p> :
      scoped && !filter.scope ? <p>{t('Enter an ID to view authorized files.','অনুমোদিত ফাইল দেখতে আইডি দিন।')}</p> :
      !data?<p>{t('Loading…','লোড হচ্ছে…')}</p>:<>
        {!data.items.length && <p>{t('No files found','কোনো ফাইল নেই')}</p>}
        {data.items.map(item=>{
          const expired = item.metadata.expires && Date.parse(item.metadata.expires)<=now
          const ready = item.state==='ready' && !expired
          return <article key={item.id}>
            <div className="fileIcon">{ready && item.type.startsWith('image/')?<Preview item={item}/>:<FolderOpen aria-hidden/>}</div>
            <div><h2>{item.name}</h2><div>{item.metadata.folder} · {expired?t('Expired','মেয়াদ শেষ'):label(item.state)}</div>
              <small>{[item.metadata.tags,item.metadata.credit,item.metadata.expires?.slice(0,10)].filter(Boolean).join(' · ')}</small></div>
            <div>{ready && <button disabled={busy} onClick={()=>perform('download',item)}>{t('Download','ডাউনলোড')}</button>}
              {ready && kind==='public' && <button disabled={busy} onClick={()=>perform('copy',item)}>{t('Copy link','লিংক কপি')}</button>}
              {item.managed && <>
                {item.state==='quarantine' && <button disabled={busy} onClick={()=>perform('scan',item)}>{t('Retry scan','আবার স্ক্যান')}</button>}
                <button disabled={busy} onClick={()=>{edit(item);window.scrollTo(0,0)}}>{t('Edit','সম্পাদনা')}</button>
                <button disabled={busy||item.referenced} onClick={()=>perform('delete',item)}>{item.referenced?t('In use','ব্যবহৃত'):t('Delete','মুছুন')}</button>
              </>}
            </div>
          </article>
        })}
        {filter.page>0 && <button disabled={busy} onClick={()=>refresh({...filter,page:filter.page-1})}>{t('Previous','আগের')}</button>}
        {data.more && <button disabled={busy} onClick={()=>refresh({...filter,page:filter.page+1})}>{t('Next','পরবর্তী')}</button>}
      </>}
  </div>
  return admin?<main>{content}</main>:content
}
