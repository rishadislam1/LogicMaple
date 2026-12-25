'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import { useCopy } from '../../assessments/copy'
import type { Schema } from '../../articles/model'
import { Preview, type Detail, type ProductData } from '../../store/tools/catalogue'
import { platforms } from '../../store/tools/platforms'
import '../../store/tools/tools.css'

const blank: ProductData = {
  title: '', summary: '', category: '', useCase: '', systems: [], formats: [], priceBdt: 0, compatibility: '',
  prerequisites: '', permissions: '', licence: '', updates: '', supportMonths: 12, demoInput: '', demoOutput: '',
  version: '', changes: '', screenshots: [], tutorials: []
}
const texts = [
  ['title', 'Title'], ['category', 'Category'], ['useCase', 'Use case'], ['version', 'Version'], ['compatibility', 'Compatibility']
] as const
const long = [
  ['summary', 'Summary'], ['prerequisites', 'Prerequisites'], ['permissions', 'Permissions and privacy'], ['licence', 'Licence terms'],
  ['updates', 'Update policy'], ['demoInput', 'Demo input'], ['demoOutput', 'Demo output'], ['changes', 'Changes in this version']
] as const

export default function Page() {
  const t = useCopy()
  const [list, setList] = useState<Schema['ToolCard'][]>()
  const [current, setCurrent] = useState<Detail>()
  const [draft, setDraft] = useState<ProductData>(blank)
  const [slug, setSlug] = useState('')
  const [formats, setFormats] = useState('')
  const [preview, setPreview] = useState(false)
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    const r = await api.GET('/v1/automation/admin', { cache: 'no-store' })
    if (r.data) setList(r.data.items)
    else say('error')
  }
  useEffect(() => {
    api.GET('/v1/automation/admin', { cache: 'no-store' }).then(r => {
      if (r.data) setList(r.data.items)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'error')
    }).catch(() => say('error'))
  }, [])

  function show(detail?: Detail) {
    setCurrent(detail); setDraft(detail?.product ?? blank); setSlug(detail?.card.slug ?? '')
    setFormats(detail?.product.formats.join(', ') ?? ''); setPreview(false)
  }
  async function open(target: string) {
    say('')
    const r = await api.GET('/v1/automation/admin/{slug}', { cache: 'no-store', params: { path: { slug: target } } })
    if (r.data) show(r.data)
    else say('error')
  }
  async function act(action: string) {
    setBusy(true); say('')
    try {
      const r = await api.POST('/v1/automation/admin', {
        headers: await eligibilityHeaders(),
        body: {
          id: current?.card.id ?? null, slug, revision: current?.card.revision ?? 0, action,
          product: action === 'save' ? { ...draft, formats: formats.split(',').map(x => x.trim().toLowerCase()).filter(Boolean) } : null
        }
      })
      if (r.data) { show(r.data); say(t('Saved.', 'সংরক্ষিত।')); await load() }
      else say(r.response.status === 409 ? t('Changed elsewhere. Reopen the product.', 'অন্যত্র পরিবর্তিত। আবার খুলুন।')
        : (r.error as { title?: string })?.title ?? t('Not allowed.', 'অনুমতি নেই।'))
    } catch { say(t('Connection interrupted.', 'সংযোগ বিচ্ছিন্ন।')) } finally { setBusy(false) }
  }
  function screenshot(file?: File) {
    if (!file) return
    if (file.type !== 'image/png' || file.size > 250_000) { say(t('Use a PNG up to 250 KB.', '২৫০ KB পর্যন্ত PNG দিন।')); return }
    const reader = new FileReader()
    reader.onload = () => setDraft(d => ({ ...d, screenshots: [...d.screenshots, String(reader.result)].slice(0, 4) }))
    reader.readAsDataURL(file)
  }

  const state = current?.card.state
  const locked = state === 'review'
  if (message === 'denied') return <main className="automation"><p role="alert">{t('Staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></main>
  return <main className="automation">
    <title>{t('Tool products', 'টুল পণ্য') + ' | LogicMaple'}</title>
    <nav className="row"><a href="/admin">LogicMaple admin</a><a href="/admin/tools/builds">{t('Builds and updates', 'বিল্ড ও আপডেট')}</a><a href="/admin/licences">{t('Licences', 'লাইসেন্স')}</a><a href="/store/tools">{t('Public catalogue', 'ক্যাটালগ')}</a></nav>
    <h1>{t('Tool products', 'টুল পণ্য')}</h1>
    <p role="status">{message === 'error' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    <div className="row">
      <button onClick={() => show()}>{t('New product', 'নতুন পণ্য')}</button>
      {!list ? <span>{t('Loading…', 'লোড হচ্ছে…')}</span> : !list.length ? <span>{t('No products yet.', 'এখনও পণ্য নেই।')}</span> :
        list.map(x => <button key={x.id} aria-pressed={current?.card.id === x.id} onClick={() => open(x.slug)}>{x.title} · {x.state} · r{x.revision}</button>)}
    </div>
    <form className="tool-filter" onSubmit={(e: FormEvent) => { e.preventDefault(); void act('save') }}>
      <label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} readOnly={!!current} value={slug} onChange={e => setSlug(e.target.value)} /></label>
      {texts.map(([key, label]) => <label key={key}>{label}<input required={key === 'title'} readOnly={locked} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>)}
      <label>{t('File types, comma separated', 'ফাইলের ধরন')}<input readOnly={locked} value={formats} onChange={e => setFormats(e.target.value)} /></label>
      <label>{t('Price ৳', 'মূল্য ৳')}<input type="number" min="0" step=".01" readOnly={locked} value={draft.priceBdt} onChange={e => setDraft({ ...draft, priceBdt: Number(e.target.value) })} /></label>
      <label>{t('Support months', 'সহায়তার মাস')}<input type="number" min="0" max="600" readOnly={locked} value={draft.supportMonths} onChange={e => setDraft({ ...draft, supportMonths: Number(e.target.value) })} /></label>
      {long.map(([key, label]) => <label key={key}>{label}<textarea readOnly={locked} rows={3} maxLength={4000} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })} /></label>)}
      <label>{t('Tutorial IDs, comma separated', 'টিউটোরিয়াল আইডি')}<input readOnly={locked} value={draft.tutorials.join(', ')} onChange={e => setDraft({ ...draft, tutorials: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} /></label>
      <fieldset disabled={locked}><legend>{t('Systems', 'সিস্টেম')}</legend>{platforms.map(x => <label key={x}>
        <input type="checkbox" checked={draft.systems.includes(x)} onChange={e => setDraft({ ...draft, systems: e.target.checked ? [...draft.systems, x] : draft.systems.filter(y => y !== x) })} /> {x} </label>)}</fieldset>
      <label>{t('Add PNG screenshot', 'স্ক্রিনশট যোগ করুন')}<input type="file" accept="image/png" disabled={locked} onChange={e => screenshot(e.target.files?.[0])} /></label>
      {draft.screenshots.length > 0 && <button type="button" disabled={locked} onClick={() => setDraft({ ...draft, screenshots: [] })}>{t('Remove screenshots', 'স্ক্রিনশট সরান')} ({draft.screenshots.length})</button>}
      <button disabled={busy || locked}>{t('Save draft', 'খসড়া সংরক্ষণ')}</button>
    </form>
    <div className="row">
      {state === 'draft' && <button disabled={busy} onClick={() => act('submit')}>{t('Submit saved draft', 'যাচাইয়ে পাঠান')}</button>}
      {state === 'review' && <><button disabled={busy} onClick={() => act('publish')}>{t('Publish', 'প্রকাশ')}</button>
        <button disabled={busy} onClick={() => act('return')}>{t('Return to draft', 'খসড়ায় ফেরত')}</button></>}
      {state === 'published' && <button disabled={busy} onClick={() => confirm(t('Archive this product? New buyers will no longer see it.', 'আর্কাইভ করবেন?')) && void act('archive')}>{t('Archive', 'আর্কাইভ')}</button>}
      <button aria-pressed={preview} onClick={() => setPreview(!preview)}>{t('Preview', 'প্রিভিউ')}</button>
    </div>
    {preview && <Preview product={draft} history={current?.history ?? []} />}
  </main>
}
