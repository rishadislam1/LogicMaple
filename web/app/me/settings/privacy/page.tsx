'use client'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { useStudioCopy } from '../../../services/copy'
import '../../../store/tools/tools.css'

export default function Page() {
  const { t } = useStudioCopy()
  const [rows, setRows] = useState<Schema['DataRequestView'][]>()
  const [problem, fail] = useState('')
  const [busy, wait] = useState(false)
  const [consent, setConsent] = useState<Schema['ConsentEntry'][]>([])
  const [removal, setRemoval] = useState({ password: '', code: '', confirm: '' })
  const [removed, setRemoved] = useState(false)
  const [refusal, refuse] = useState('')
  const load = useCallback(() => {
    api.GET('/v1/operations/requests/mine', { cache: 'no-store' }).then(r => {
      if (r.data) setRows(r.data)
      else fail(r.response.status === 401 ? 'denied' : 'offline')
    }).catch(() => fail('offline'))
  }, [])
  useEffect(load, [load])
  useEffect(() => {
    api.GET('/v1/privacy/consent', { cache: 'no-store' }).then(r => { if (r.data) setConsent(r.data) }).catch(() => {})
  }, [])

  async function remove(event: React.FormEvent) {
    event.preventDefault()
    wait(true); refuse('')
    try {
      const token = await api.GET('/v1/auth/csrf')
      if (!token.data) return refuse(t('Could not reach the service. Try again.', 'সেবায় পৌঁছানো যায়নি। আবার চেষ্টা করুন।'))
      const { response, error } = await api.POST('/v1/privacy/delete', {
        headers: { 'X-CSRF': token.data.token }, body: { password: removal.password, code: removal.code || null, confirm: removal.confirm }
      })
      if (response.ok) setRemoved(true)
      else refuse((error as { title?: string } | undefined)?.title ?? t('Your account was not deleted. Try again.', 'আপনার অ্যাকাউন্ট মোছা হয়নি। আবার চেষ্টা করুন।'))
    } catch { refuse(t('Could not reach the service. Try again.', 'সেবায় পৌঁছানো যায়নি। আবার চেষ্টা করুন।')) } finally { wait(false) }
  }

  async function ask(kind: string) {
    wait(true); fail('')
    try {
      const token = await api.GET('/v1/auth/csrf')
      if (!token.data) return fail('offline')
      const { response } = await api.POST('/v1/operations/requests', { headers: { 'X-CSRF': token.data.token }, body: { kind } })
      if (response.ok) load(); else fail(response.status === 409 ? 'open' : response.status === 401 ? 'denied' : 'offline')
    } catch { fail('offline') } finally { wait(false) }
  }

  if (removed) return <section className="automation"><p role="status">{t('Your account has been deleted.', 'আপনার অ্যাকাউন্ট মুছে ফেলা হয়েছে।')} <a href="/">{t('Home', 'হোম')}</a></p></section>
  if (problem === 'denied') return <section className="automation"><p role="alert">{t('Sign in to manage your data.', 'আপনার তথ্য পরিচালনা করতে সাইন ইন করুন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></section>
  return <section className="automation">
    <title>Your data | LogicMaple</title>
    <nav className="row"><a href="/me/settings">{t('Settings', 'সেটিংস')}</a></nav>
    <h1>{t('Your data', 'আপনার তথ্য')}</h1>
    <p><a href="/api/v1/privacy/export" download>{t('Download my data', 'আমার তথ্য ডাউনলোড করুন')}</a></p>
    <p>{t('The download is a JSON file. Saved transcripts, shortlists and uploaded project files are not in it; save them from their own pages.', 'ডাউনলোডটি একটি JSON ফাইল। সংরক্ষিত ট্রান্সক্রিপ্ট, শর্টলিস্ট ও আপলোড করা প্রজেক্ট ফাইল এতে থাকে না; সেগুলো নিজ নিজ পৃষ্ঠা থেকে সংরক্ষণ করুন।')}</p>
    <h2>{t('Ask staff for help', 'কর্মীদের সাহায্য চান')}</h2>
    <p className="row">
      <button disabled={busy} onClick={() => ask('export')}>{t('Request a copy', 'কপি চাই')}</button>
      <button disabled={busy} onClick={() => ask('deletion')}>{t('Request deletion', 'মুছে ফেলার অনুরোধ')}</button>
    </p>
    <p role="alert">{problem === 'open' ? t('You already have an open request of this kind.', 'এই ধরনের একটি অনুরোধ আগে থেকেই খোলা আছে।') : problem === 'offline' ? t('Could not reach the service. Try again.', 'সেবায় পৌঁছানো যায়নি। আবার চেষ্টা করুন।') : ''}</p>
    {!rows ? <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : !rows.length ? <p>{t('No requests yet.', 'এখনো কোনো অনুরোধ নেই।')}</p> : <ul>{rows.map(x => <li key={x.id}>
      {x.kind === 'export' ? t('Copy of data', 'তথ্যের কপি') : t('Account deletion', 'অ্যাকাউন্ট মুছে ফেলা')} · {x.state} · {x.created.slice(0, 10)}{x.note && ' · ' + x.note}
    </li>)}</ul>}
    <h2>{t('Analytics consent history', 'অ্যানালিটিক্স সম্মতির ইতিহাস')}</h2>
    {consent.length ? <ul>{consent.map(x => <li key={x.at}>{x.at.slice(0, 10)} · {x.change.includes('analytics=True') ? t('Allowed', 'অনুমোদিত') : t('Not allowed', 'অনুমোদিত নয়')}</li>)}</ul>
      : <p>{t('No changes recorded.', 'কোনো পরিবর্তন নথিবদ্ধ নেই।')}</p>}
    <h2>{t('Delete my account', 'আমার অ্যাকাউন্ট মুছুন')}</h2>
    <p>{t('This cannot be undone. Planning data, saved files, messages and access to courses and tools are removed. Invoices are kept without your address, and Studio project records are kept. Close open Studio projects first.', 'এটি ফেরানো যাবে না। পরিকল্পনার তথ্য, সংরক্ষিত ফাইল, বার্তা এবং কোর্স ও টুলের প্রবেশাধিকার মুছে যাবে। ঠিকানা ছাড়া ইনভয়েস এবং স্টুডিও প্রজেক্টের রেকর্ড রাখা হবে। আগে খোলা স্টুডিও প্রজেক্ট বন্ধ করুন।')}</p>
    <form onSubmit={remove}>
      <p><label>{t('Password', 'পাসওয়ার্ড')} <input type="password" autoComplete="current-password" required value={removal.password} onChange={e => setRemoval({ ...removal, password: e.target.value })} /></label></p>
      <p><label>{t('Authenticator code, if you use one', 'অথেনটিকেটর কোড, যদি ব্যবহার করেন')} <input inputMode="numeric" autoComplete="one-time-code" value={removal.code} onChange={e => setRemoval({ ...removal, code: e.target.value })} /></label></p>
      <p><label>{t('Type DELETE to confirm', 'নিশ্চিত করতে DELETE লিখুন')} <input required value={removal.confirm} onChange={e => setRemoval({ ...removal, confirm: e.target.value })} /></label></p>
      <p><button disabled={busy || removal.confirm !== 'DELETE'}>{t('Delete my account', 'আমার অ্যাকাউন্ট মুছুন')}</button></p>
    </form>
    <p role="alert">{refusal}</p>
  </section>
}
