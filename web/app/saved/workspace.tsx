'use client'

import { useEffect, useState } from 'react'
import { api, eligibilityHeaders } from '../eligibility/client'
import { useSettings } from '../store'
import { detail, empty, key, local, store, type Schema, type List, type Target, type T } from './model'
import { Comparison } from './table'
import './saved.css'

function useLanguage() {
  const bn = useSettings().language === 'bn'
  const t:T = (a,b) => bn ? b : a
  return {bn,t}
}

export function Shared() {
  const {bn,t} = useLanguage()
  const [value,show] = useState<Schema['PublicComparison']>()
  const [status,set] = useState(0)
  const [attempt,retry] = useState(0)
  useEffect(() => {
    let active = true
    let timer:ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const token = location.hash.slice(1)
        if (!/^[0-9a-f-]{36}$/.test(token)) { set(404); return }
        const {data,response} = await api.POST('/v1/admissions/comparisons/read',{body:{token},headers:await eligibilityHeaders()})
        if (!active) return
        if (!data) { set(response.status); return }
        const ms = Date.parse(data.expires)-Date.now()
        if (ms <= 0) { set(404); return }
        show(data)
        set(200)
        timer = setTimeout(refresh,Math.min(ms,60000))
      } catch { if (active) set(503) }
    }
    function changed() { location.reload() }
    window.addEventListener('hashchange',changed)
    void refresh()
    return () => { active=false; clearTimeout(timer); window.removeEventListener('hashchange',changed) }
  },[attempt])
  return <section className="wrap shortlist"><h1>{t('Shared comparison','শেয়ার করা তুলনা')}</h1>
    {status === 200 && value ? <>
      <p>{t('Read only · Expires','শুধু দেখুন · মেয়াদ')} {new Date(value.expires).toLocaleString()}</p>
      <Comparison targets={value.targets} bn={bn}/>
    </> : status === 404 ? <p role="alert">{t('This link has expired, was revoked or is invalid.','লিংকটির মেয়াদ শেষ, বাতিল বা ভুল।')}</p>
      : status === 0 ? <p role="status">{t('Loading…','লোড হচ্ছে…')}</p> :
        <button onClick={() => retry(attempt+1)}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>}
  </section>
}

function Label({item,bn}:{item:Target;bn:boolean}) {
  const [name,set] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    detail(item,bn?'bn':'en',controller.signal,true).then(d => { if (!controller.signal.aborted) set(d.title) })
      .catch(() => { if (!controller.signal.aborted) set(key(item)) })
    return () => controller.abort()
  },[item,bn])
  return <a href={'/'+key(item)}>{name || key(item)}</a>
}

const path = '/v1/admissions/saved'
const shares = '/v1/admissions/saved/links'
export function Saved() {
  const {bn,t} = useLanguage()
  const [device,setDevice] = useState<Target[]>([])
  const [state,setState] = useState<Schema['ShortlistState']>()
  const [links,setLinks] = useState<Schema['ComparisonLink'][]>([])
  const [access,status] = useState(0)
  const [account,switchMode] = useState(false)
  const [selection,select] = useState<string[]>([])
  const [message,say] = useState('')
  const [busy,lock] = useState(false)
  const [page,go] = useState(0)
  const [folder,filter] = useState('')
  const [days,setDays] = useState(7)
  const [now,tick] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()),60000)
    return () => clearInterval(timer)
  },[])
  useEffect(() => {
    let active = true
    function loadLocal() {
      try { setDevice(local()) } catch { say(bn ? 'স্টোরেজ পাওয়া যায়নি।' : 'Device storage unavailable.') }
    }
    loadLocal()
    window.addEventListener('storage',loadLocal)
    async function load() {
      try {
        const {data,response} = await api.GET(path)
        if (!active) return
        if (!data) { status(response.status); return }
        const result = await api.GET(shares)
        if (!active) return
        if (!result.data) throw Error()
        setState(data)
        setLinks(result.data)
        status(200)
      } catch { if (active) status(503) }
    }
    void load()
    return () => { active=false; window.removeEventListener('storage',loadLocal) }
  },[bn])
  const list:List = state?.list ?? empty
  const group = account && list.folders.find(f => f.name === folder)
  const items = account ? group ? group.targets : list.choices.map(c => c.target) : device
  const chosen = items.filter(item => selection.includes(key(item)))
  const shown = items.slice(page*6,page*6+6)
  function mode(member:boolean, name='') {
    switchMode(member)
    filter(name)
    select([])
    go(0)
    say('')
  }
  async function run(action:()=>Promise<void>) {
    if (busy) return
    lock(true)
    say('')
    try { await action() }
    catch (error) {
      say(error instanceof Error && error.message === '409' ?
        t('Changed on another device. Reload before editing.','অন্য ডিভাইসে বদলেছে। আবার লোড করুন।') :
        t('Could not save. Check access, duplicate names and limits, then retry.','সংরক্ষণ হয়নি। অনুমতি, নাম ও সীমা পরীক্ষা করুন।'))
    } finally { lock(false) }
  }
  async function save(next:List) {
    if (!state) throw Error()
    const {data,response} = await api.PUT(path,{headers:await eligibilityHeaders(),body:{list:next,version:state.version}})
    if (!data) throw Error(String(response.status))
    setState(data)
    say(t('Saved to account.','অ্যাকাউন্টে সংরক্ষিত।'))
  }
  async function merge() {
    const {data,response} = await api.POST('/v1/admissions/saved/merge',{headers:await eligibilityHeaders(),body:{targets:device}})
    if (!data) throw Error(String(response.status))
    setState(data)
    mode(true)
    say(t('Merged. Your device copy is unchanged.','একত্রিত হয়েছে। ডিভাইসের কপি অপরিবর্তিত।'))
  }
  async function remove(item:Target) {
    const keep = (x:Target) => key(x)!==key(item)
    if (account) {
      if (!confirm(t('Remove from all collections and delete this note? Existing links remain active.','সব সংগ্রহ ও নোট থেকে মুছবেন? লিংক সক্রিয় থাকবে।'))) return
      await save({...list,choices:list.choices.filter(c => keep(c.target)),folders:list.folders.map(f => ({...f,targets:f.targets.filter(keep)}))})
    } else {
      const next = local().filter(keep)
      store(next)
      setDevice(next)
    }
    select(selection.filter(k => k!==key(item)))
    go(0)
  }
  async function share() {
    const {data} = await api.POST(shares,{headers:await eligibilityHeaders(),body:{days,targets:chosen}})
    if (!data) throw Error()
    setLinks([data,...links])
    say(t('Read-only link created below.','নিচে শুধু দেখার লিংক তৈরি হয়েছে।'))
  }
  async function revoke(token:string) {
    if (!confirm(t('Revoke this link for everyone?', 'সবার জন্য লিংকটি বাতিল করবেন?'))) return
    const {response} = await api.DELETE('/v1/admissions/saved/links/{token}',{headers:await eligibilityHeaders(),params:{path:{token}}})
    if (!response.ok) throw Error()
    setLinks(links.filter(l => l.token !== token))
    say(t('Link revoked.','লিংক বাতিল হয়েছে।'))
  }
  return <section className="wrap shortlist">
    <h1>{t('Your shortlist','আপনার পছন্দের তালিকা')}</h1>
    <p>{t('Save items on this device from a destination, university or programme page. Merge only when you want a copy in your account.',
      'দেশ, বিশ্ববিদ্যালয় বা প্রোগ্রাম থেকে এই ডিভাইসে রাখুন। ইচ্ছা হলে অ্যাকাউন্টে একত্রিত করুন।')}</p>
    <div className="save-actions">
      <a href="/countries">{t('Countries','দেশ')}</a><a href="/universities">{t('Universities','বিশ্ববিদ্যালয়')}</a>
      <a href="/programmes">{t('Programmes','প্রোগ্রাম')}</a><a href="/search">{t('Search','অনুসন্ধান')}</a>
    </div>
    {!access ? <p role="status">{t('Checking account…','অ্যাকাউন্ট যাচাই হচ্ছে…')}</p> :
      access === 401 || access === 403 ? <p>{t('Student sign-in required for notes, collections and sharing.','নোট, সংগ্রহ ও শেয়ারের জন্য শিক্ষার্থী হিসেবে প্রবেশ করুন।')} <a href="/me/settings">{t('Account','অ্যাকাউন্ট')}</a></p> :
      access !== 200 ? <button onClick={() => location.reload()}>{t('Account unavailable. Retry','আবার চেষ্টা করুন')}</button> :
      <div className="save-actions">
        <button disabled={busy} aria-pressed={!account} onClick={() => mode(false)}>{t('This device','এই ডিভাইস')} ({device.length})</button>
        <button disabled={busy} aria-pressed={account} onClick={() => mode(true)}>{t('My account','আমার অ্যাকাউন্ট')} ({list.choices.length})</button>
        {device.length > 0 && <button disabled={busy} className="action" onClick={() => void run(merge)}>
          {t('Merge device favourites into account','ডিভাইসের পছন্দ অ্যাকাউন্টে একত্রিত করুন')}</button>}
      </div>}
    <p role="status">{busy ? t('Saving…','সংরক্ষণ হচ্ছে…') : message}</p>
    {account && <div className="save-actions">
      <label>{t('Collection','সংগ্রহ')} <select value={folder} onChange={e => mode(true,e.target.value)}>
        <option value="">{t('All favourites','সব পছন্দ')}</option>
        {list.folders.map(f => <option key={f.name}>{f.name}</option>)}</select></label>
      {group && <button disabled={busy} onClick={() => void run(async () => {
        if (!confirm(t('Delete this collection? Favourites will remain.','সংগ্রহ মুছবেন? পছন্দগুলো থাকবে।'))) return
        await save({...list,folders:list.folders.filter(f => f.name!==folder)})
        mode(true)
      })}>{t('Delete collection','সংগ্রহ মুছুন')}</button>}
    </div>}
    {!items.length && <p>{t('No saved items here yet.','এখানে এখনো কিছু নেই।')}</p>}
    <ul className="saved-items">{shown.map(item => {
      const id = key(item)
      const checked = selection.includes(id)
      const note = list.choices.find(c => key(c.target)===id)?.note
      return <li key={String(account)+id}>
        <div className="save-actions">
          <label><input type="checkbox" checked={checked} disabled={!checked && chosen.length>=6}
            onChange={() => select(checked ? selection.filter(s => s!==id) : [...selection,id])}/>
            {t('Compare','তুলনা')} · {item.kind === 'countries' ? t('Country','দেশ') :
              item.kind === 'universities' ? t('University','বিশ্ববিদ্যালয়') : item.kind === 'scholarships' ?
                t('Scholarship','বৃত্তি') : t('Programme','প্রোগ্রাম')}</label>
          <Label item={item} bn={bn}/>
          <button disabled={busy} onClick={() => void run(() => remove(item))}>{t('Remove','সরান')}</button>
        </div>
        {account && <form className="save-actions" onSubmit={e => {
          e.preventDefault()
          const value = String(new FormData(e.currentTarget).get('note')).trim()
          void run(() => save({...list,choices:list.choices.map(c => key(c.target)===id ? {...c,note:value||null} : c)}))
        }}>
          <label>{t('Private note','ব্যক্তিগত নোট')} <textarea name="note" rows={2} maxLength={1000} defaultValue={note ?? ''}/></label>
          <button disabled={busy}>{t('Save note','নোট রাখুন')}</button>
        </form>}
      </li>
    })}</ul>
    <div className="save-actions">
      {page>0 && <button onClick={() => go(page-1)}>{t('Previous','আগের')}</button>}
      {(page+1)*6 < items.length && <button onClick={() => go(page+1)}>{t('Next','পরের')}</button>}
      {chosen.length>0 && <button onClick={() => select([])}>{t('Clear selection','নির্বাচন বাতিল')} ({chosen.length})</button>}
    </div>
    {account && chosen.length>0 && <>
      <form className="save-actions" onSubmit={e => {
        e.preventDefault()
        const name = String(new FormData(e.currentTarget).get('collection')).trim()
        void run(() => save({...list,folders:[...list.folders,{name,targets:chosen}]}))
      }}>
        <label>{t('New collection','নতুন সংগ্রহ')} <input name="collection" required maxLength={80}/></label>
        <button disabled={busy}>{t('Create from selection','নির্বাচন থেকে তৈরি করুন')}</button>
      </form>
      <div className="save-actions">{list.folders.map(f => <button key={f.name} disabled={busy}
        onClick={() => void run(async () => {
          const next = f.name===folder ? f.targets.filter(x => !selection.includes(key(x))) :
            [...f.targets,...chosen.filter(x => !f.targets.some(y => key(y)===key(x)))]
          await save({...list,folders:list.folders.map(row => row.name===f.name ? {...row,targets:next} : row)})
          select([])
          go(0)
        })}>{f.name===folder ? t('Remove selected from','নির্বাচিত সরান') : t('Add selected to','নির্বাচিত যোগ করুন')} {f.name}</button>)}</div>
    </>}
    <Comparison targets={chosen} bn={bn}/>
    {account && <>
      <h2>{t('Shared links','শেয়ার করা লিংক')}</h2>
      <p>{t('Anyone with a link can see the selected public records until expiry or revocation. Notes and searches stay private.',
        'মেয়াদ শেষ বা বাতিলের আগে লিংক দিয়ে প্রকাশিত তথ্য দেখা যাবে। নোট ও অনুসন্ধান ব্যক্তিগত থাকবে।')}</p>
      {chosen.length>=2 && <div className="save-actions">
        <label>{t('Days until expiry','মেয়াদ (দিন)')} <select value={days} onChange={e => setDays(Number(e.target.value))}>
          {[1,7,30].map(d => <option key={d}>{d}</option>)}</select></label>
        <button disabled={busy} onClick={() => void run(share)}>{t('Create read-only link','শুধু দেখার লিংক তৈরি')}</button>
      </div>}
      {!links.length && <p>{t('No links created.','লিংক তৈরি হয়নি।')}</p>}
      {links.map(link => <div key={link.token} className="save-actions">
        {Date.parse(link.expires)>now ? <a href={'/compare#'+link.token} target="_blank" rel="noreferrer">
          {t('Open or copy link','লিংক খুলুন বা কপি করুন')} · {link.targets.length}</a> : t('Expired','মেয়াদ শেষ')}
        <time dateTime={link.expires}>{new Date(link.expires).toLocaleString()}</time>
        <button disabled={busy} onClick={() => void run(() => revoke(link.token))}>{t('Revoke','বাতিল')}</button>
      </div>)}
      <h2>{t('Saved searches','সংরক্ষিত অনুসন্ধান')}</h2>
      {!list.searches.length && <a href="/search">{t('Save a search from the catalogue','অনুসন্ধান সংরক্ষণ করুন')}</a>}
      {list.searches.map(s => <div key={s.name} className="save-actions"><a href={s.url}>{s.name}</a>
        <button disabled={busy} onClick={() => void run(() => save({...list,searches:list.searches.filter(x => x.name!==s.name)}))}>
          {t('Delete search','অনুসন্ধান মুছুন')}</button></div>)}
    </>}
  </section>
}
