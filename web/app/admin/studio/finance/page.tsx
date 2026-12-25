'use client'
import { useEffect, useState } from 'react'
import { api } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { money, useStudioCopy } from '../../../services/copy'
import '../../../store/tools/tools.css'

export default function Page() {
  const { t } = useStudioCopy()
  const [rows, setRows] = useState<Schema['FinanceRow'][]>()
  const [attention, setAttention] = useState(false)
  const [message, say] = useState('')
  useEffect(() => {
    api.GET('/v1/studio/finance', { cache: 'no-store' }).then(r => {
      if (r.data) setRows(r.data)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'offline')
    }).catch(() => say('offline'))
  }, [])
  if (message === 'denied') return <section className="automation"><p role="alert">{t('Finance access with MFA is required.', 'MFA সহ ফাইন্যান্স প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></section>
  const shown = rows?.filter(x => !attention || x.overdue || x.disputed || Number(x.pending) > 0)
  const totals = [...new Set(rows?.map(x => x.currency))].map(currency => {
    const own = rows!.filter(x => x.currency === currency)
    const sum = (pick: (x: Schema['FinanceRow']) => number | string) => own.reduce((n, x) => n + Number(pick(x)), 0)
    return { currency, billed: sum(x => x.total), paid: sum(x => x.paid), refunded: sum(x => x.refunded), outstanding: sum(x => x.outstanding) }
  })
  return <section className="automation">
    <title>Studio reconciliation | LogicMaple admin</title>
    <nav className="row"><a href="/admin/studio">{t('Studio enquiries', 'স্টুডিও অনুরোধ')}</a></nav>
    <h1>{t('Studio reconciliation', 'স্টুডিও হিসাব মিলান')}</h1>
    <p role="status">{message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : ''}</p>
    {totals.map(x => <p key={x.currency}><strong>{x.currency}</strong>: {t('billed', 'বিল')} {money(x.currency, x.billed)} · {t('received', 'গৃহীত')} {money(x.currency, x.paid)} · {t('refunded', 'ফেরত')} {money(x.currency, x.refunded)} · {t('outstanding', 'বাকি')} {money(x.currency, x.outstanding)}</p>)}
    <label className="row"><input type="checkbox" checked={attention} onChange={e => setAttention(e.target.checked)} /> <span>{t('Needs attention only', 'শুধু মনোযোগ প্রয়োজন')}</span></label>
    {!shown ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !shown.length ? <p>{t('No invoices to show.', 'কোনো ইনভয়েস নেই।')}</p> : shown.map(x => <article className="tool-card" key={x.number}>
      <a href={'/me/projects/account?id=' + x.project}>{x.number} · {x.title} · {x.reference}</a>
      <span>{money(x.currency, x.total)} · {t('received', 'গৃহীত')} {money(x.currency, x.paid)} · {t('outstanding', 'বাকি')} {money(x.currency, x.outstanding)} · {x.state} · {t('due', 'তারিখ')} {x.due}
        {x.overdue && <strong> · {t('Overdue', 'বিলম্বিত')}</strong>}{Number(x.pending) > 0 && <strong> · {t('Waiting on provider', 'প্রোভাইডারের অপেক্ষায়')}</strong>}</span>
    </article>)}
  </section>
}
