'use client'

import { useEffect, useState } from 'react'
import { Brand } from '../brand'
import { useSettings } from '../store'
import { createDirectoryClient } from '../api/client'
import type { components } from '../api/schema'
import { asForm, blank, destinationFields, institutionFields, type Value } from './field-model'
import { Fields } from './fields'
import { pickName } from './names'
import './catalogue.css'

type Schemas = components['schemas']
type Row = Schemas['DestinationView'] | Schemas['InstitutionView']
const api = createDirectoryClient()
export default function CatalogueAdmin({ countries }: { countries: boolean }) {
  const language = useSettings().language
  const bn = language === 'bn'
  const t = (en: string, local: string) => bn ? local : en
  const [rights, setRights] = useState<Schemas['CataloguePermissions']>()
  const [rows, setRows] = useState<Row[]>([])
  const [next, setNext] = useState<string>()
  const [scope, setScope] = useState({ q: '', after: undefined as string | undefined })
  const [loading, setLoading] = useState(true)
  const [failure, setFailure] = useState(0)
  const [version, reload] = useState(0)
  const [editing, edit] = useState<Row | 'new'>()
  const [model, setModel] = useState<Record<string, Value>>({})
  const [includeFacts, setIncludeFacts] = useState(false)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const schema = countries ? destinationFields : institutionFields

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    Promise.all([
      api.GET('/v1/catalogue/admin/access', { signal }),
      countries ? api.GET('/v1/catalogue/admin/destinations', { signal, params: { query: scope } })
        : api.GET('/v1/catalogue/admin/institutions', { signal, params: { query: scope } })
    ]).then(([access, result]) => {
      if (signal.aborted) return
      setRights(access.data)
      setRows(result.data?.items ?? [])
      setNext(result.data?.next ?? undefined)
      setFailure(!access.data ? access.response.status : !result.data ? result.response.status : 0)
    }).catch(() => { if (!signal.aborted) setFailure(503) })
      .finally(() => { if (!signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [countries, scope, version])

  function refresh(query = scope.q, after?: string) {
    setLoading(true)
    setScope({ q: query, after })
    reload(value => value + 1)
  }

  function select(row: Row | 'new') {
    edit(row)
    setModel(row === 'new' || !row.facts ? blank(schema) : asForm(row.facts))
    setIncludeFacts(row !== 'new' && Boolean(row.facts))
    setNotice('')
  }

  async function save(form: FormData, state: string) {
    if (!editing || saving) return
    if (state !== 'draft' && !window.confirm(state === 'verified' ? t('Publish these verified details?', 'যাচাইকৃত তথ্য প্রকাশ করবেন?') : t('Archive this record?', 'রেকর্ডটি আর্কাইভ করবেন?'))) return
    setSaving(true)
    setNotice('')
    const row = editing === 'new' ? undefined : editing
    const field = (name: string) => String(form.get(name) ?? '').trim()
    try {
      const csrf = (await api.GET('/v1/auth/csrf')).data
      if (!csrf) { setNotice(t('Session unavailable.', 'সেশন পাওয়া যায়নি।')); return }
      const headers = { 'X-CSRF': csrf.token }
      const revision = row?.revision ?? 0
      const response = countries
        ? await api.PUT('/v1/catalogue/admin/destinations/{code}', {
          params: { path: { code: field('code') } }, headers, body: {
            code: field('code'), name: field('name'), territoryCode: field('territory'), revision, state,
            facts: includeFacts ? model as unknown as Schemas['DestinationFacts'] : null,
          },
        }) : row && 'id' in row
          ? await api.PUT('/v1/catalogue/admin/institutions/{id}', {
            params: { path: { id: row.id } }, headers, body: {
              destinationCode: field('destination'), facts: model as unknown as Schemas['InstitutionFacts'], revision, state,
            },
          }) : await api.POST('/v1/catalogue/admin/institutions', { headers, body: {
            destinationCode: field('destination'), facts: model as unknown as Schemas['InstitutionFacts'], revision, state,
          } })
      if (response.response.ok && response.data) {
        select(response.data)
        setNotice(t('Changes saved.', 'পরিবর্তন সংরক্ষিত হয়েছে।'))
        refresh(scope.q, scope.after)
      } else {
        const status = response.response.status
        const detail = response.error && typeof response.error === 'object' && 'title' in response.error &&
          typeof response.error.title === 'string' ? response.error.title : ''
        setNotice(detail || (status === 409 ? t('The record changed or is in use. Reload before saving.', 'রেকর্ড পরিবর্তিত বা ব্যবহৃত হয়েছে।') :
          status === 403 ? t('A publisher must make this change.', 'এই পরিবর্তন প্রকাশককে করতে হবে।') :
          t('Review the required fields and try again.', 'প্রয়োজনীয় তথ্য যাচাই করে আবার চেষ্টা করুন।')))
      }
    } catch { setNotice(t('Save failed. Try again.', 'সংরক্ষণ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।')) }
    finally { setSaving(false) }
  }

  const heading = countries ? t('Destination editor', 'গন্তব্য সম্পাদনা') : t('University editor', 'বিশ্ববিদ্যালয় সম্পাদনা')
  const row = editing === 'new' ? undefined : editing
  return <main className="catalogue wrap cat-admin">
    <title>{heading + ' | LogicMaple'}</title>
    <div className="cat-nav"><Brand /><a href="/admin">{t('Administration', 'প্রশাসন')}</a>
      <a href={countries ? '/admin/directory/institutions' : '/admin/directory/countries'}>
        {countries ? t('University editor', 'বিশ্ববিদ্যালয় সম্পাদনা') : t('Destination editor', 'গন্তব্য সম্পাদনা')}
      </a></div>
    <h1>{heading}</h1>
    {loading && <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p>}
    {!loading && failure !== 0 && <div role="alert">
      {[401, 403].includes(failure) ? <p>{t('Directory staff access and MFA are required.', 'ডিরেক্টরি অনুমতি ও এমএফএ প্রয়োজন।')}</p>
        : <button onClick={() => refresh()}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}
    </div>}
    {rights && failure === 0 && <>
      <form className="cat-search" onSubmit={event => {
        event.preventDefault()
        refresh(String(new FormData(event.currentTarget).get('q') ?? ''))
      }}>
        <label>{t('Search names', 'নাম খুঁজুন')}<input name="q" type="search" maxLength={120} defaultValue={scope.q} /></label>
        <button>{t('Search', 'খুঁজুন')}</button>
        {rights.edit && <button type="button" onClick={() => select('new')}>{t('New record', 'নতুন রেকর্ড')}</button>}
      </form>
      {!loading && rows.length === 0 && <p>{t('No matching records.', 'মিল আছে এমন রেকর্ড নেই।')}</p>}
      <ul className="cat-list">{rows.map(item => {
        const key = 'code' in item ? item.code : item.id
        return <li key={key}><span>{'name' in item ? item.name : pickName(item.facts.names, language)}</span>
          <small>{item.coverage}</small><button type="button" onClick={() => select(item)}>{t('Open record', 'রেকর্ড খুলুন')}</button></li>
      })}</ul>
      {next && <button onClick={() => refresh(scope.q, next)}>{t('Next page', 'পরের পৃষ্ঠা')}</button>}
      {scope.after && <button onClick={() => refresh()}>{t('First page', 'প্রথম পৃষ্ঠা')}</button>}
      {editing && <form className="cat-edit" key={row ? ('code' in row ? row.code : row.id) + ':' + row.revision : 'new'}
        onSubmit={event => {
          event.preventDefault()
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
          void save(new FormData(event.currentTarget), submitter?.value || 'draft')
        }}>
        <h2>{row ? t('Edit record', 'রেকর্ড সম্পাদনা') : t('New record', 'নতুন রেকর্ড')}</h2>
        <p role="status">{notice}</p>
        {countries ? <>
          <label>{t('Destination code', 'গন্তব্য কোড')}<input name="code" maxLength={2} minLength={2} required
            readOnly={!!row} defaultValue={row && 'code' in row ? row.code : ''} /></label>
          <label>{t('Index name', 'সূচির নাম')}<input name="name" maxLength={200} required defaultValue={row && 'name' in row ? row.name : ''} /></label>
          <label>{t('Territory code', 'অঞ্চল কোড')}<input name="territory" maxLength={2} minLength={2} required
            defaultValue={row && 'territoryCode' in row ? row.territoryCode : ''} /></label>
          <label className="cat-checkbox"><input type="checkbox" checked={includeFacts} onChange={event => setIncludeFacts(event.target.checked)} />
            {t('Include destination facts and evidence', 'গন্তব্যের তথ্য ও প্রমাণ যোগ করুন')}</label>
        </> : <label>{t('Home destination code', 'প্রধান গন্তব্য কোড')}<input name="destination" maxLength={2} minLength={2} required
          defaultValue={row && 'destinationCode' in row ? row.destinationCode : ''} /></label>}
        {(!countries || includeFacts) && <Fields schema={schema} model={model} onChange={setModel} bn={bn} />}
        <div className="cat-buttons">
          {(row?.coverage !== 'verified' && row?.coverage !== 'archived' || rights.publish) &&
            <button value="draft" disabled={saving}>{t('Save draft', 'খসড়া সংরক্ষণ')}</button>}
          {rights.publish && <button value="verified" disabled={saving || countries && !includeFacts}>{t('Publish', 'প্রকাশ করুন')}</button>}
          {rights.publish && row && row.coverage !== 'archived' && <button value="archived" disabled={saving}>{t('Archive', 'আর্কাইভ করুন')}</button>}
          <button type="button" onClick={() => edit(undefined)}>{t('Close', 'বন্ধ করুন')}</button>
        </div>
      </form>}
    </>}
  </main>
}
