'use client'
import {go} from '../go'

import './desk.css'
import { useEffect, useState } from 'react'
import { ArrowUpRight, Search, ShieldCheck } from 'lucide-react'
import { Brand } from '../brand'
import { useSettings } from '../store'
import type { components } from '../api/schema'
import { api, change, route } from './actions'
import JobMonitor from './jobs'
import { CoverageMatrix, SourceRegistry } from './sources'
import Reconciliation from './reconciliation'
import CountryExpansion from './expansion'
import DataQuality from './quality'
import { NotificationBell } from '../notifications'

const sections: Record<string,string[]> = {
  dashboard:['Overview','সারাংশ'], users:['Users','ব্যবহারকারী'], staff:['Staff','কর্মী'],
  roles:['Staff roles','কর্মীর ভূমিকা'], permissions:['Permission matrix','অনুমতি তালিকা'],
  sessions:['Sessions','সেশন'], invitations:['Invitations','আমন্ত্রণ'], history:['Access history','প্রবেশের ইতিহাস'],
  audit:['Audit log','পরিবর্তনের ইতিহাস'], flags:['Feature flags','ফিচার নিয়ন্ত্রণ'], settings:['Site settings','সাইট সেটিংস'],
  jobs:['Live job monitor','লাইভ কাজের মনিটর'],
  sources:['Source rights','উৎসের অনুমতি'], coverage:['Coverage matrix','কভারেজ তালিকা'],
  reconciliation:['Data reconciliation','তথ্য সমন্বয়'],
  expansion:['Country expansion','দেশ সম্প্রসারণ'],
  quality:['Data quality','তথ্যের মান'],
  directory:['Directory catalogue','ডিরেক্টরি ক্যাটালগ'], admissions:['Programme editor','প্রোগ্রাম সম্পাদক']
}
const empty = '00000000-0000-0000-0000-000000000000'
type Data = components['schemas']['Workspace']

export default function Workspace({section, country}: {section:string; country?: string}) {
  const bn = useSettings().language === 'bn'
  const t = (a:string,b:string) => bn ? b : a
  const name = (key:string) => sections[key]?.[bn ? 1 : 0] ?? key
  const [data,setData] = useState<Data>()
  const [command,find] = useState('')
  const [message,say] = useState('')
  const [busy,wait] = useState(false)
  const [error,fail] = useState(0)
  const [filter,load] = useState({ page:0, query:'' })
  const params = {section, ...filter}
  const dashboard = section === 'dashboard'
  useEffect(()=>{
    let current = true
    api.GET('/v1/auth/admin/workspace',{ params:{query:{ section,...filter }} }).then(({data,response})=>{
      if (!current) return
      if (!data) fail(response.status)
      else setData(data)
    }).catch(()=>{ if (current) fail(503) })
    return ()=>{ current = false }
  },[section,filter])
  function refresh(page:number, query = filter.query) {
    setData(undefined)
    fail(0)
    load({page,query})
  }
  async function apply(action:string,id:string,value = '') {
    if (busy || !confirm(t('Confirm change','পরিবর্তন নিশ্চিত করুন') + ' · ' + action + ' ' + value + '?')) return
    wait(true)
    try {
      const status = await change(action,id,value)
      if (status === 204) {
        say(t('Change saved','সংরক্ষিত হয়েছে'))
        refresh(0)
      } else if ([401,403].includes(status)) fail(status)
      else say(status === 409 ? t('Check MFA and current roles. The last owner must stay.','এমএফএ ও ভূমিকা দেখুন। শেষ মালিককে সরানো যাবে না।') : t('Change rejected','পরিবর্তন প্রত্যাখ্যাত'))
    } catch { say(t('Connection failed','সংযোগ ব্যর্থ')) }
    finally { wait(false) }
  }
  const links = data?.sections.filter(key=>[name(key),key].join(' ').toLowerCase().includes(command.trim().toLowerCase())) ?? []
  const cards = ['users','sessions','invitations'] as const
  const paged = !['dashboard','settings','flags','permissions','jobs','sources','coverage','expansion','reconciliation','quality'].includes(section)
  return <div className="desk">
    <title>{name(section) + ' | LogicMaple'}</title>
    <aside>
      <Brand />
      <p><ShieldCheck size={18} aria-hidden/> {t('Administration','প্রশাসন')}</p>
      {data && !error && <>
        <form onSubmit={e=>{e.preventDefault(); if(links.length) go(route(links[0]))}}>
          <label><Search size={16} aria-hidden/>
            <input aria-label={t('Search commands','কমান্ড খুঁজুন')} placeholder={t('Find a command','কমান্ড খুঁজুন')} value={command} onChange={e=>find(e.target.value)}/>
          </label>
        </form>
        <nav>{links.map(key=><a key={key} href={route(key)} aria-current={key===section?'page':undefined}>{name(key)}</a>)}
          {!links.length && t('No commands','কমান্ড নেই')}</nav>
      </>}
      {data && !error && <p><a href="/admin/media/video">{t('Owned video','নিজস্ব ভিডিও')} ↗</a> · <a href="/admin/media/assets">{t('Media library','মিডিয়া লাইব্রেরি')} ↗</a></p>}
      {data && !error && <p><a href="/admin/commerce">{t('Orders and discounts','অর্ডার ও ছাড়')} ↗</a> · <a href="/admin/operations/analytics">{t('Operations and reports','পরিচালনা ও রিপোর্ট')} ↗</a></p>}
      {data && !error && <p><a href="/admin/notifications">{t('Notification delivery','বিজ্ঞপ্তি বিতরণ')} ↗</a></p>}
      {data && !error && <p><a href="/admin/studio">{t('Studio enquiries','স্টুডিও অনুরোধ')}</a></p>}
      {data && !error && <p><a href="/admin/support">{t('Support and navigation','সহায়তা ও নেভিগেশন')}</a></p>}
      {data && !error && <p><a href="/admin/ai">{t('Student tool settings','শিক্ষার্থী টুল সেটিংস')}</a></p>}
      {data && !error && <p><a href="/admin/community">{t('Community moderation','আলোচনা পর্যালোচনা')} ↗</a></p>}
      {data && !error && <p><a href="/admin/learning">{t('Academy management','একাডেমি পরিচালনা')} ↗</a></p>}
      {data && !error && <p><a href="/admin/media/hub">{t('Video editor','ভিডিও সম্পাদনা')} ↗</a></p>}
      {data && !error && <p><a href="/admin/content/tutorials">{t('Tutorial editor','পাঠ সম্পাদনা')} ↗</a> · <a href="/admin/content/articles">{t('Article editor','প্রবন্ধ সম্পাদনা')} ↗</a></p>}
      <a href="/me/settings">{t('My account','আমার অ্যাকাউন্ট')} ↗</a>
      <NotificationBell />
    </aside>
    <main>
      <h1>{name(section)}</h1>
      <div role="status">{busy ? t('Saving…','সংরক্ষণ চলছে…') : message}</div>
      {error ? <div role="alert">{error===401 ? <a href="/auth/sign-in">{t('Sign in','সাইন ইন')}</a> :
        error===403 ? t('Access denied. Check your role and MFA.','অনুমতি নেই। ভূমিকা ও এমএফএ দেখুন।') :
        <button onClick={()=>refresh(0)}>{t('Retry','আবার চেষ্টা করুন')}</button>}</div> :
      !data ? <p>{t('Loading…','লোড হচ্ছে…')}</p> : <>
        {data.showNotice && data.notice && <blockquote>{data.notice}</blockquote>}
        {dashboard && <>
          <div className="metrics">{cards.map(key=><div key={key}><span>{name(key)}</span>
            <strong>{Number(data[key]).toLocaleString(bn?'bn':'en')}</strong></div>)}</div>
          <h2>{t('Quick actions','দ্রুত কাজ')}</h2>
          {data.sections.filter(key=>key!=='dashboard').map(key=><a className="jump" key={key} href={route(key)}>{name(key)}<ArrowUpRight aria-hidden/></a>)}
        </>}
        {section==='jobs' && <JobMonitor bn={bn} />}
        {section==='sources' && <SourceRegistry bn={bn} country={country} />}
        {section==='coverage' && <CoverageMatrix bn={bn} />}
        {section==='reconciliation' && <Reconciliation bn={bn} country={country} />}
        {section==='expansion' && <CountryExpansion bn={bn} />}
        {section==='quality' && <DataQuality bn={bn} />}
        {section==='flags' && <button disabled={busy} onClick={()=>apply('banner',empty,data.showNotice?'off':'on')}>
          {data.showNotice?t('Disable public banner','সাইটের বার্তা বন্ধ করুন'):t('Enable public banner','সাইটের বার্তা চালু করুন')}</button>}
        {section==='settings' && <form onSubmit={e=>{e.preventDefault(); void apply('notice',empty,String(new FormData(e.currentTarget).get('notice')) )}}>
          <label>{t('Public site announcement','সাইটের প্রকাশ্য বার্তা')}<input name="notice" defaultValue={data.notice} maxLength={160}/></label>
          <button disabled={busy}>{t('Save','সংরক্ষণ')}</button></form>}
        {paged && <form onSubmit={e=>{e.preventDefault(); refresh(0,String(new FormData(e.currentTarget).get('q')))}}>
          <input type="search" name="q" aria-label={t('Filter','ফিল্টার')} maxLength={100} defaultValue={filter.query}
            placeholder={['history','audit'].includes(section)?t('Action','কাজ'):t('Email','ইমেইল')}/>
          <button>{t('Filter','ফিল্টার')}</button>
          {['users','staff','history','audit'].includes(section) && <a href={'/api/v1/auth/admin/export?'+new URLSearchParams({...params,page:String(filter.page)})}>{t('Export page · CSV','পৃষ্ঠা রপ্তানি · CSV')}</a>}
        </form>}
        {section==='roles' && <p>{t('Grant requires MFA. Invitations expire in seven days. Role changes sign the user out.','ভূমিকার জন্য এমএফএ আবশ্যক। আমন্ত্রণ সাত দিন বৈধ। পরিবর্তনে সাইন আউট হবে।')}</p>}
        {(paged || section==='permissions') && <ul>{data.rows.length===0 && <li>{t('No records','কোনো তথ্য নেই')}</li>}
          {data.rows.map(row=><li key={row.id+row.label}><div><strong>{row.label}</strong>
            <div>{section==='permissions'?row.detail.split(', ').map(name).join(' · '):row.detail}</div></div>
            {section==='roles' && <form onSubmit={e=>{
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              void apply(String(form.get('action')),row.id,String(form.get('role')))
            }}>
              <select name="role" aria-label={t('Role','ভূমিকা')+' '+row.label}>{data.roles.map(role=><option key={role}>{role}</option>)}</select>
              <select name="action" aria-label={t('Action','কাজ')+' '+row.label}>
                <option value="invite">{t('Invite','আমন্ত্রণ')}</option><option value="grant">{t('Grant','যোগ করুন')}</option>
                <option value="remove">{t('Remove','সরান')}</option></select>
              <button disabled={busy}>{t('Apply','প্রয়োগ')}</button></form>}
            {section==='sessions' && <button disabled={busy} onClick={()=>apply('terminate',row.id)}>{t('Terminate','শেষ করুন')}</button>}
            {section==='invitations' && <button disabled={busy} onClick={()=>apply('cancel',row.id)}>{t('Cancel','বাতিল')}</button>}
          </li>)}</ul>}
        {filter.page>0 && <button onClick={()=>refresh(filter.page-1)}>{t('Previous','আগের')}</button>}
        {data.more && <button onClick={()=>refresh(filter.page+1)}>{t('Next','পরবর্তী')}</button>}
      </>}
    </main>
  </div>
}
