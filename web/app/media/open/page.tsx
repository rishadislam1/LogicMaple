'use client'

import { useState } from 'react'
import { useSettings } from '../../store'
import { download } from '../access'

export default function OpenFile() {
  const bn = useSettings().language === 'bn'
  const [status,set] = useState('')
  return <section className="account">
    <title>LogicMaple | Download</title>
    <h1>{bn?'ফাইল ডাউনলোড':'Download file'}</h1>
    <button disabled={!!status} onClick={async()=>{
      const token = location.hash.slice(1)
      history.replaceState(null,'',location.pathname)
      set(bn?'অপেক্ষা করুন':'Please wait')
      try { await download(token); set(bn?'ডাউনলোড শুরু হয়েছে':'Download started') }
      catch { set(bn?'মেয়াদ শেষ বা অনুমতি নেই':'Link expired or access denied') }
    }}>{bn?'ডাউনলোড':'Download'}</button>
    <p role="status">{status}</p>
  </section>
}
