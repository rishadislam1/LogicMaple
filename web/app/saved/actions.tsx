'use client'

import { useEffect, useState } from 'react'
import { useSettings } from '../store'
import { api, eligibilityHeaders } from '../eligibility/client'
import { key, local, store, type Target } from './model'
import './saved.css'

export function Favourite({kind, id}: {kind:string; id:string}) {
  const bn = useSettings().language === 'bn'
  const [on,set] = useState(false)
  const [error,fail] = useState(false)
  const target: Target = { kind, key:kind === 'countries' ? id.toUpperCase() : id.toLowerCase() }
  const ref = key(target)
  useEffect(() => {
    function sync() {
      try { set(local().some(t => key(t) === ref)) } catch { fail(true) }
    }
    sync()
    window.addEventListener('storage',sync)
    return () => window.removeEventListener('storage',sync)
  },[ref])
  return <div className="save-actions">
    <button type="button" aria-pressed={on} onClick={() => {
      try {
        const current = local()
        const exists = current.some(t => key(t) === ref)
        store(exists ? current.filter(t => key(t) !== ref) : [...current,target])
        set(!exists)
        fail(false)
      } catch { fail(true) }
    }}>{on ? bn ? 'ডিভাইস থেকে সরান' : 'Remove from device' : bn ? 'ডিভাইসে রাখুন' : 'Save on this device'}</button>
    <a href="/me/saved">{bn ? 'তালিকা ও তুলনা' : 'Shortlist and compare'}</a>
    {error && <span role="alert">{bn ? 'স্টোরেজ বা ৬০টির সীমা পরীক্ষা করুন।' : 'Check browser storage or the 60-item limit.'}</span>}
  </div>
}

export function SaveSearch({url}:{url:string}) {
  const bn = useSettings().language === 'bn'
  const [message,say] = useState('')
  const [busy,lock] = useState(false)
  return <details className="save-query"><summary>{bn ? 'অনুসন্ধান সংরক্ষণ' : 'Save search'}</summary>
    <form className="save-actions" onSubmit={async e => {
      e.preventDefault()
      const name = String(new FormData(e.currentTarget).get('name')).trim()
      lock(true)
      try {
        const {data,response} = await api.GET('/v1/admissions/saved')
        if ([401,403].includes(response.status)) { say(bn ? 'শিক্ষার্থী হিসেবে প্রবেশ করুন।' : 'Sign in as a student.'); return }
        if (!data) throw Error()
        const list = {...data.list, searches:[...data.list.searches,{name,url}]}
        const saved = await api.PUT('/v1/admissions/saved',{body:{...data,list},headers:await eligibilityHeaders()})
        if (!saved.data) throw Error()
        say(bn ? 'সংরক্ষিত।' : 'Search saved.')
      } catch { say(bn ? 'নতুন নাম দিয়ে আবার চেষ্টা করুন।' : 'Check the name and retry. Use a unique name and up to 30 searches.') }
      finally { lock(false) }
    }}>
      <label>{bn ? 'নাম' : 'Search name'} <input name="name" required maxLength={80}/></label>
      <button disabled={busy}>{bn ? 'অ্যাকাউন্টে রাখুন' : 'Save to account'}</button>
      <a href="/me/saved">{bn ? 'সংরক্ষিত অনুসন্ধান' : 'Saved searches'}</a>
      <span role="status">{message}</span>
    </form></details>
}
