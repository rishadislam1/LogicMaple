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
  const load = useCallback(() => {
    api.GET('/v1/operations/requests/mine', { cache: 'no-store' }).then(r => {
      if (r.data) setRows(r.data)
      else fail(r.response.status === 401 ? 'denied' : 'offline')
    }).catch(() => fail('offline'))
  }, [])
  useEffect(load, [load])

  async function ask(kind: string) {
    wait(true); fail('')
    try {
      const token = await api.GET('/v1/auth/csrf')
      if (!token.data) return fail('offline')
      const { response } = await api.POST('/v1/operations/requests', { headers: { 'X-CSRF': token.data.token }, body: { kind } })
      if (response.ok) load(); else fail(response.status === 409 ? 'open' : response.status === 401 ? 'denied' : 'offline')
    } catch { fail('offline') } finally { wait(false) }
  }

  if (problem === 'denied') return <section className="automation"><p role="alert">{t('Sign in to manage your data.', 'আপনার তথ্য পরিচালনা করতে সাইন ইন করুন।')} <a href="/login">{t('Sign in', 'সাইন ইন')}</a></p></section>
  return <section className="automation">
    <title>Your data | LogicMaple</title>
    <nav className="row"><a href="/me/settings">{t('Settings', 'সেটিংস')}</a></nav>
    <h1>{t('Your data', 'আপনার তথ্য')}</h1>
    <p>{t('Ask for a copy of your data or for your account to be deleted. Staff handle each request; nothing is removed automatically. Records we must keep, such as payments, are explained in the reply.', 'আপনার তথ্যের কপি বা অ্যাকাউন্ট মুছতে অনুরোধ করুন। কর্মীরা প্রতিটি অনুরোধ দেখেন; স্বয়ংক্রিয়ভাবে কিছু মোছা হয় না। যেসব রেকর্ড রাখতে হয়, যেমন পেমেন্ট, তা উত্তরে জানানো হবে।')}</p>
    <p className="row">
      <button disabled={busy} onClick={() => ask('export')}>{t('Request a copy', 'কপি চাই')}</button>
      <button disabled={busy} onClick={() => ask('deletion')}>{t('Request deletion', 'মুছে ফেলার অনুরোধ')}</button>
    </p>
    <p role="alert">{problem === 'open' ? t('You already have an open request of this kind.', 'এই ধরনের একটি অনুরোধ আগে থেকেই খোলা আছে।') : problem === 'offline' ? t('Could not reach the service. Try again.', 'সেবায় পৌঁছানো যায়নি। আবার চেষ্টা করুন।') : ''}</p>
    {!rows ? <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : !rows.length ? <p>{t('No requests yet.', 'এখনো কোনো অনুরোধ নেই।')}</p> : <ul>{rows.map(x => <li key={x.id}>
      {x.kind === 'export' ? t('Copy of data', 'তথ্যের কপি') : t('Account deletion', 'অ্যাকাউন্ট মুছে ফেলা')} · {x.state} · {x.created.slice(0, 10)}{x.note && ' · ' + x.note}
    </li>)}</ul>}
  </section>
}
