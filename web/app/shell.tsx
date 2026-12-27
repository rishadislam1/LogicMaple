'use client'
import { navigated } from './go'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ChevronDown, Globe2, Menu, Moon, Search, Sun } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useDispatch } from 'react-redux'
import { NotificationBell } from './notifications'
import { labels, defaults } from './site/links'
import type { Schema } from './articles/model'
import { realtime, useRealtime } from './realtime'
import { createDirectoryClient } from './api/client'
import { Brand } from './brand'
import { currencies } from './preferences'
import { usePreferences, useSettings } from './store'
import { SearchBox } from './search/search-box'
import { Panel, Toast } from './ui'

// Signed-out, loading and refused states render no title of their own. This one stands in until a page provides one.
function useFallbackTitle(){
  useEffect(()=>{
    const fallback=Object.assign(document.createElement('title'),{textContent:'LogicMaple'})
    fallback.dataset.fallback=''
    const sync=()=>{
      const own=[...document.head.querySelectorAll('title:not([data-fallback])')].some(title=>title.textContent)
      if(own)fallback.remove()
      else if(!fallback.isConnected)document.head.append(fallback)
    }
    const watcher=new MutationObserver(sync)
    watcher.observe(document.head,{childList:true,subtree:true,characterData:true})
    sync()
    return ()=>{watcher.disconnect();fallback.remove()}
  },[])
}

function Links({items,close}:{items:string[];close?:()=>void}){
  const bn=useSettings().language==='bn'
  const {session}=useRealtime()
  return items.map(key=>labels[key]&&(
    key==='me'&&session==='visitor'?<a key={key} href="/auth/sign-in" onClick={close}>{bn?'সাইন ইন':'Sign in'}</a>:
    <a key={key} href={'/'+key} onClick={close}>{labels[key][bn?1:0]}</a>))
}

type Section = 'menu' | 'search' | 'preferences'
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname()
  useFallbackTitle()
  const dispatch = useDispatch()
  // One live connection per signed-in browser store, shared by every screen.
  useEffect(() => {
    dispatch(realtime.actions.start())
    return () => { dispatch(realtime.actions.stop()) }
  }, [dispatch])
  if (path === '/admin' || path.startsWith('/admin/')) return <>{children}</>
  return <PublicShell home={path === '/'} footerBrand={path !== '/' && path !== '/search'}>{children}</PublicShell>
}

function PublicShell({ children, home, footerBrand }: { children: ReactNode; home: boolean; footerBrand: boolean }) {
  const { theme, language, currency } = useSettings()
  const save = usePreferences()
  const bn = language === 'bn'
  const [panel, setPanel] = useState<Section>()
  const [menu,changeMenu]=useState<Schema['SiteMenu']>(defaults)
  useEffect(()=>{
    const controller=new AbortController()
    createDirectoryClient().GET('/v1/navigation',{signal:controller.signal}).then(({data})=>{
      if(data?.header?.length&&data.footer?.length)changeMenu(data)
    }).catch(()=>changeMenu(defaults))
    return ()=>controller.abort()
  },[])
  const [announcement, announce] = useState('')
  useEffect(() => {
    createDirectoryClient().GET('/v1/site').then(({data}) => announce(data?.message ?? ''))
      .catch(() => announce(''))
  }, [])
  const [notice, setNotice] = useState('')
  const dismiss = useCallback(() => setNotice(''), [])
  const close = () => setPanel(undefined)
  useEffect(() => {
    // Pages change without a reload, so open panels and menus have to be closed here.
    const tidy = () => {
      setPanel(undefined)
      document.querySelectorAll('header details[open]').forEach(menu => menu.removeAttribute('open'))
    }
    window.addEventListener(navigated, tidy)
    window.addEventListener('popstate', tidy)
    return () => { window.removeEventListener(navigated, tidy); window.removeEventListener('popstate', tidy) }
  }, [])
  const titles = bn ? { menu: 'মেনু', preferences: 'ভাষা ও মুদ্রা', search: 'LogicMaple-এ খুঁজুন' }
    : { menu: 'Menu', preferences: 'Language and currency', search: 'Search LogicMaple' }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey ||
        document.querySelector('dialog[open]') || (event.target instanceof HTMLElement &&
        event.target.closest('input,select,textarea,[contenteditable]'))) return
      event.preventDefault()
      setPanel('search')
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])
  const locale = (bn ? 'বাংলা' : 'EN') + ' · ' + currency
  const preferences = <button className="locale" aria-label={locale + ', ' + titles.preferences}
    aria-haspopup="dialog" onClick={() => setPanel('preferences')}>
    <Globe2 size={18} aria-hidden />{locale}<ChevronDown size={15} aria-hidden />
  </button>
  return <>
    <a className="skip" href="#main">{bn ? 'মূল বিষয়বস্তুতে যান' : 'Skip to content'}</a>
    <header><div className={'wrap top' + (home ? ' top-home' : '')}>
      <div className="header-brand"><Brand /></div>
      <nav aria-label={bn ? 'প্রধান' : 'Primary'}><Links items={menu.header}/></nav>
      <div className="utilities">
        <NotificationBell />
        <button className="icon" aria-label={titles.search} aria-keyshortcuts="/" aria-haspopup="dialog"
          onClick={() => setPanel('search')}><Search size={21} /></button>
        {preferences}
        <button className="icon" aria-label={bn ? 'ডার্ক মোড' : 'Dark mode'} aria-pressed={theme === 'dark'}
          onClick={() => save({ theme: theme === 'light' ? 'dark' : 'light' })}>
          {theme === 'light' ? <Moon size={20} /> : <Sun size={21} />}
        </button>
        <button className="icon menu" aria-label={titles.menu} aria-haspopup="dialog"
          aria-expanded={panel === 'menu'} onClick={() => setPanel('menu')}><Menu /></button>
      </div>
    </div></header>
    {announcement && <div role="status" className="wrap" style={{overflowWrap:'anywhere',paddingBlock:12,borderBottom:'3px solid var(--orange)'}}>{announcement}</div>}
    <main id="main" tabIndex={-1}>{children}</main>
    <footer><div className="wrap foot">
      {footerBrand && <Brand full />}
      <nav aria-label={bn ? 'ফুটার' : 'Footer'}><Links items={menu.footer}/></nav>
      {preferences}
    </div></footer>
    {panel && <Panel key={panel} title={titles[panel]} close={close} drawer={panel === 'menu'}>
      {panel === 'menu' && <><Brand /><nav aria-label={titles.menu}><Links items={[...new Set([...menu.header,'help','me'])]} close={close} /></nav>{preferences}</>}
      {panel === 'search' && <SearchBox/>}
      {panel === 'preferences' && <form className="settings" onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const language = data.get('language') === 'bn' ? 'bn' : 'en'
        save({ language, currency: currencies.find(item => item === data.get('currency')) ?? 'BDT' })
        close()
        setNotice(language === 'bn' ? 'পছন্দ সংরক্ষণ করা হয়েছে' : 'Preferences saved')
      }}>
        <label>{bn ? 'ভাষা' : 'Language'}<select name="language" defaultValue={language}>
          <option value="en">English</option><option value="bn">বাংলা</option>
        </select></label>
        <label>{bn ? 'মুদ্রা' : 'Currency'}<select name="currency" defaultValue={currency}>
          {currencies.map(code => <option key={code}>{code}</option>)}
        </select></label>
        <button className="action">{bn ? 'সংরক্ষণ করুন' : 'Save preferences'}</button>
      </form>}
    </Panel>}
    {notice && <Toast message={notice} dismiss={dismiss} />}
  </>
}
