'use client'
import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import { useCopy } from '../../../assessments/copy'
import type { Schema } from '../../../articles/model'
import '../../../store/tools/tools.css'

export default function Page() {
  const t = useCopy()
  const [items, setItems] = useState<Schema['LibraryItem'][]>()
  const [link, setLink] = useState<{ build: string; url: string }>()
  const [status, say] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    api.GET('/v1/downloads/library', { cache: 'no-store' }).then(r => {
      if (r.data) setItems(r.data)
      else say(r.response.status === 401 ? 'signin' : 'error')
    }).catch(() => say('error'))
  }, [])
  async function prepare(licence: string, build: string) {
    setBusy(true); say(''); setLink(undefined)
    try {
      const r = await api.POST('/v1/downloads/links', { headers: await eligibilityHeaders(), body: { licence, build } })
      if (r.data) setLink({ build, url: r.data.url })
      else say(r.response.status === 403 ? 'denied' : 'error')
    } catch { say('error') } finally { setBusy(false) }
  }
  async function ask(event: FormEvent<HTMLFormElement>, licence: string) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true); say('')
    try {
      const r = await api.POST('/v1/me/support', {
        headers: await eligibilityHeaders(),
        body: { id: null, version: 0, subject: String(fields.get('subject')), message: String(fields.get('message')), resolve: false, licence }
      })
      if (r.data) { form.reset(); say('sent') }
      else say('error')
    } catch { say('error') } finally { setBusy(false) }
  }
  const title = t('My tools', 'আমার টুল')
  const day = (value: string) => value.slice(0, 10)
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="row"><a href="/store/tools">{t('Automation tools', 'অটোমেশন টুল')}</a><a href="/me/licences">{t('Devices and activation', 'ডিভাইস ও অ্যাক্টিভেশন')}</a><a href="/me/support">{t('Support tickets', 'সহায়তার টিকিট')}</a></nav>
    <h1>{title}</h1>
    <p>{t('Updates are never installed for you. Download one when you choose to.', 'কোনো আপডেট নিজে থেকে ইনস্টল হয় না। আপনি চাইলে ডাউনলোড করুন।')}</p>
    <p role="status">{status === 'signin' ? <a href="/auth/sign-in">{t('Sign in to see your tools', 'সাইন ইন করুন')}</a>
      : status === 'denied' ? t('This download is not covered by your licence.', 'আপনার লাইসেন্সে এই ডাউনলোড নেই।')
      : status === 'sent' ? t('Ticket opened. See support tickets for replies.', 'টিকিট খোলা হয়েছে।')
      : status === 'error' ? t('Something went wrong. Try again.', 'আবার চেষ্টা করুন।') : ''}</p>
    {!items ? !status && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !items.length ? <p>{t('You have not bought a tool yet.', 'এখনও কোনো টুল কেনেননি।')}</p> :
      items.map(x => <article className="tool-card" key={x.licence} id={x.licence}>
        <h2>{x.title}</h2>
        <p>{x.active ? t('Licence active', 'লাইসেন্স সক্রিয়') : t('Licence not active', 'লাইসেন্স নিষ্ক্রিয়') + ' (' + x.state + ')'} · {t('Devices', 'ডিভাইস')} {x.devices}/{x.seats}
          {' · '}{t('Updates included until', 'আপডেট পাবেন')} {day(x.updatesUntil)}</p>
        {!x.builds.length && <p>{t('No download has been released yet.', 'এখনও কোনো ডাউনলোড প্রকাশ হয়নি।')}</p>}
        {x.builds.map(b => <details key={b.id} open={b === x.builds[0]}>
          <summary>{t('Version', 'সংস্করণ')} {b.version} · {day(b.released)}{b.withdrawn ? ' · ' + t('withdrawn', 'প্রত্যাহার') : b.eligible ? '' : ' · ' + t('not covered', 'লাইসেন্সে নেই')}</summary>
          <h3>{t('Release notes', 'রিলিজ নোট')}</h3><p>{b.changes}</p>
          <h3>{t('Installation', 'ইনস্টল')}</h3><p style={{ whiteSpace: 'pre-wrap' }}>{b.guide}</p>
          <p><small>SHA-256 <code>{b.sha256}</code> · {(Number(b.size) / 1024).toFixed(0)} KB<br />{t('Check it after downloading: Get-FileHash on Windows, sha256sum on Linux.', 'ডাউনলোডের পর মিলিয়ে নিন।')}</small></p>
          {b.eligible && <p className="row"><button disabled={busy} onClick={() => prepare(x.licence, b.id)}>{t('Prepare download', 'ডাউনলোড প্রস্তুত করুন')}</button>
            {link?.build === b.id && <a href={link.url} download>{t('Download now (link lasts five minutes)', 'এখন ডাউনলোড করুন (পাঁচ মিনিট)')}</a>}</p>}
        </details>)}
        <details><summary>{t('Get support for this tool', 'এই টুলের সহায়তা')}</summary>
          <form className="tool-filter" onSubmit={event => void ask(event, x.licence)}>
            <label>{t('Subject', 'বিষয়')}<input name="subject" required maxLength={100} /></label>
            <label>{t('What happened?', 'কী হয়েছে?')}<textarea name="message" required maxLength={2000} rows={4} /></label>
            <button disabled={busy}>{t('Open ticket', 'টিকিট খুলুন')}</button>
          </form>
          <p><small>{t('Never include passwords, activation codes or your data files.', 'পাসওয়ার্ড, কোড বা ডেটা ফাইল দেবেন না।')}</small></p>
        </details>
      </article>)}
  </section>
}
