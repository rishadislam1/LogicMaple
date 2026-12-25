'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import { useCopy } from '../../assessments/copy'
import type { Schema } from '../../articles/model'
import '../../store/tools/tools.css'

const blank = { id: '00000000-0000-0000-0000-000000000000', tool: '', title: '', seats: 1, priceBdt: 0, courses: [] as string[], active: true, revision: 0 }

export default function Page() {
  const t = useCopy()
  const [offers, setOffers] = useState<Schema['OfferView'][]>([])
  const [tools, setTools] = useState<Schema['ToolCard'][]>([])
  const [licences, setLicences] = useState<Schema['LicenceView'][]>()
  const [draft, setDraft] = useState<Schema['LicenceOffer']>(blank)
  const [query, setQuery] = useState('')
  const [asked, ask] = useState<{ q: string; version: number }>({ q: '', version: 0 })
  const [reason, setReason] = useState('')
  const [email, setEmail] = useState('')
  const [message, say] = useState('')
  useEffect(() => {
    api.GET('/v1/licensing/admin', { cache: 'no-store', params: { query: { q: asked.q || undefined } } }).then(r => {
      if (r.data) setLicences(r.data)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'invalid')
    }).catch(() => say('offline'))
  }, [asked])
  useEffect(() => {
    api.GET('/v1/licensing/admin/offers', { cache: 'no-store' }).then(r => setOffers(r.data ?? []))
    api.GET('/v1/automation').then(r => setTools(r.data?.items ?? []))
  }, [asked.version])
  const refresh = () => ask(current => ({ ...current, version: current.version + 1 }))
  async function save(e: FormEvent) {
    e.preventDefault()
    const r = await api.POST('/v1/licensing/admin/offers', { headers: await eligibilityHeaders(), body: draft })
    if (r.data) { setDraft(blank); say(t('Variant saved.', 'সংরক্ষিত।')); refresh() }
    else say((r.error as { title?: string })?.title ?? t('Not saved. Reload and retry.', 'সংরক্ষণ হয়নি।'))
  }
  async function act(licence: string, action: string) {
    if (!reason.trim()) { say(t('Enter a reason first.', 'আগে কারণ লিখুন।')); return }
    if (action === 'revoke' && !confirm(t('Revoke permanently?', 'স্থায়ীভাবে বাতিল করবেন?'))) return
    const r = await api.POST('/v1/licensing/admin', { headers: await eligibilityHeaders(), body: { licence, action, reason, email: email || null } })
    if (r.data) { say(t('Done.', 'সম্পন্ন।')); refresh() }
    else say((r.error as { title?: string })?.title ?? t('Not allowed.', 'অনুমতি নেই।'))
  }
  if (message === 'denied') return <main className="automation"><p role="alert">{t('Staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></main>
  return <main className="automation">
    <title>{t('Licences', 'লাইসেন্স') + ' | LogicMaple'}</title>
    <nav className="row"><a href="/admin">LogicMaple admin</a><a href="/admin/tools">{t('Tool products', 'টুল পণ্য')}</a><a href="/admin/commerce">{t('Commerce', 'বিক্রয়')}</a></nav>
    <h1>{t('Licences', 'লাইসেন্স')}</h1>
    <p role="status">{message === 'invalid' ? t('Check the identifier.', 'আইডি দেখুন।') : message === 'offline' ? t('Could not load.', 'লোড হয়নি।') : message}</p>
    <h2>{t('Variants on sale', 'বিক্রয়ের ভ্যারিয়েন্ট')}</h2>
    <div className="row">{offers.map(x => <button key={x.offer.id} onClick={() => setDraft(x.offer)}>{x.offer.title} · {x.offer.seats} · ৳{x.offer.priceBdt}{x.offer.active ? '' : ' · ' + t('off', 'বন্ধ')}</button>)}
      <button onClick={() => setDraft(blank)}>{t('New variant', 'নতুন ভ্যারিয়েন্ট')}</button></div>
    <form className="tool-filter" onSubmit={save}>
      <label>{t('Tool', 'টুল')}<select required value={draft.tool} onChange={e => setDraft({ ...draft, tool: e.target.value })}>
        <option value="">{t('Choose…', 'বেছে নিন')}</option>{tools.map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <label>{t('Variant title', 'শিরোনাম')}<input required maxLength={100} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
      <label>{t('Seats', 'সিট')}<input type="number" min="1" max="100" required value={draft.seats} onChange={e => setDraft({ ...draft, seats: Number(e.target.value) })} /></label>
      <label>{t('Price ৳', 'মূল্য ৳')}<input type="number" min="0.01" step=".01" required value={draft.priceBdt} onChange={e => setDraft({ ...draft, priceBdt: Number(e.target.value) })} /></label>
      <label>{t('Course IDs for a bundle', 'বান্ডেলের কোর্স আইডি')}<input value={draft.courses.join(', ')} onChange={e => setDraft({ ...draft, courses: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
      <label><span><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} /> {t('On sale', 'বিক্রয়ে')}</span></label>
      <button>{t('Save variant', 'সংরক্ষণ')}</button>
    </form>
    <h2>{t('Grants', 'অনুমতি')}</h2>
    <form className="row" onSubmit={e => { e.preventDefault(); ask(current => ({ q: query.trim(), version: current.version + 1 })) }}>
      <label className="stack">{t('Licence, order or account ID', 'লাইসেন্স, অর্ডার বা অ্যাকাউন্ট আইডি')}<input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <button>{t('Find', 'খুঁজুন')}</button>
    </form>
    <div className="tool-filter">
      <label>{t('Reason for any change', 'পরিবর্তনের কারণ')}<input maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <label>{t('New owner email (transfer)', 'নতুন মালিকের ইমেইল')}<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
    </div>
    {!licences ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !licences.length ? <p>{t('No licences found.', 'লাইসেন্স নেই।')}</p> :
      licences.map(x => <article className="tool-card" key={x.id}>
        <strong>{x.title} · {x.state} · {x.devices.length}/{x.seats}</strong>
        <small>{t('Licence', 'লাইসেন্স')} {x.id}<br />{t('Order', 'অর্ডার')} {x.order}<br />{t('Account', 'অ্যাকাউন্ট')} {x.member}</small>
        <div className="row">{[['suspend', t('Suspend', 'স্থগিত')], ['restore', t('Restore', 'ফিরিয়ে দিন')], ['recover', t('Free all seats', 'সব সিট মুক্ত')], ['transfer', t('Transfer', 'স্থানান্তর')], ['revoke', t('Revoke', 'বাতিল')]]
          .map(([action, label]) => <button key={action} onClick={() => act(x.id, action)}>{label}</button>)}</div>
        <details><summary>{t('History', 'ইতিহাস')}</summary><ul>{x.history.map((h, i) => <li key={i}>{h.created.slice(0, 19)} · {h.action} · {h.detail}</li>)}</ul></details>
      </article>)}
  </main>
}
