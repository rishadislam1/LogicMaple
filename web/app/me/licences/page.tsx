'use client'
import { useEffect, useState } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import { useCopy } from '../../assessments/copy'
import type { Schema } from '../../articles/model'
import '../../store/tools/tools.css'

export default function Page() {
  const t = useCopy()
  const [items, setItems] = useState<Schema['LicenceView'][]>()
  const [code, setCode] = useState<{ licence: string; code: string; expires: string }>()
  const [status, say] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    api.GET('/v1/licensing/mine', { cache: 'no-store' }).then(r => {
      if (r.data) setItems(r.data)
      else say(r.response.status === 401 ? 'signin' : 'error')
    }).catch(() => say('error'))
  }, [version])
  async function run(work: (headers: Record<string, string>) => Promise<void>) {
    setBusy(true); say('')
    try { await work(await eligibilityHeaders()) }
    catch { say('error') }
    finally { setBusy(false) }
  }
  const activate = (licence: string) => run(async headers => {
    const r = await api.POST('/v1/licensing/codes', { headers, body: { licence } })
    if (r.data) setCode({ licence, ...r.data })
    else say('error')
  })
  const release = (activation: string) => run(async headers => {
    const r = await api.POST('/v1/licensing/release', { headers, body: { activation } })
    if (r.response.ok) setVersion(v => v + 1)
    else say(r.response.status === 409 ? 'limit' : 'error')
  })
  const title = t('My licences', 'আমার লাইসেন্স')
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="row"><a href="/store/tools">{t('Automation tools', 'অটোমেশন টুল')}</a><a href="/me/purchases/tools">{t('Downloads and support', 'ডাউনলোড ও সহায়তা')}</a><a href="/me/orders">{t('Orders', 'অর্ডার')}</a></nav>
    <h1>{title}</h1>
    <p role="status">{status === 'signin' ? <a href="/auth/sign-in">{t('Sign in to see your licences', 'সাইন ইন করুন')}</a>
      : status === 'limit' ? t('Release limit reached for this month. Contact support.', 'এই মাসের সীমা শেষ। সহায়তা নিন।')
      : status === 'error' ? t('Something went wrong. Try again.', 'আবার চেষ্টা করুন।') : ''}</p>
    {!items ? !status && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !items.length ? <p>{t('You have no licences yet.', 'এখনও লাইসেন্স নেই।')}</p> :
      items.map(x => <article className="tool-card" key={x.id}>
        <h2>{x.title}</h2>
        <p>{x.active ? t('Active', 'সক্রিয়') : t('Not active', 'নিষ্ক্রিয়') + ' (' + x.state + ')'} · {t('Devices', 'ডিভাইস')} {x.devices.length}/{x.seats}</p>
        <ul>{x.devices.map(d => <li key={d.id}>{d.name} · {d.activated.slice(0, 10)}{' '}
          <button disabled={busy} onClick={() => release(d.id)}>{t('Release', 'মুক্ত করুন')}</button></li>)}</ul>
        {x.active && <button disabled={busy} onClick={() => activate(x.id)}>{t('New activation code', 'নতুন অ্যাক্টিভেশন কোড')}</button>}
        {code?.licence === x.id && <p role="status">{t('Run this within ten minutes on your computer:', 'দশ মিনিটের মধ্যে চালান:')}
          <code> dotnet logicmaple-csv.dll activate --server YOUR-API-ADDRESS --code {code.code}</code></p>}
      </article>)}
  </section>
}
