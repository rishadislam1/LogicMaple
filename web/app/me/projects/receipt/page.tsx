'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import logo from '../../../../../src/assets/images/LogicMaple-3D.png'
import { api } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { money, useStudioCopy } from '../../../services/copy'
import '../../../store/tools/tools.css'
import '../../../services/quote.css'

export default function Page() {
  const { t } = useStudioCopy()
  const [found, setFound] = useState<{ account: Schema['ProjectAccount']; invoice: Schema['InvoiceView']; payment: Schema['PaymentLine'] } | null>()
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    api.GET('/v1/studio/projects/{id}/account', { cache: 'no-store', params: { path: { id: query.get('id') ?? '' } } }).then(r => {
      const invoice = r.data?.invoices.find(x => x.payments.some(p => p.id === query.get('payment') && p.paid))
      const payment = invoice?.payments.find(p => p.id === query.get('payment'))
      setFound(r.data && invoice && payment ? { account: r.data, invoice, payment } : null)
    }).catch(() => setFound(null))
  }, [])
  if (found === undefined) return <p className="automation">{t('Loading…', 'লোড হচ্ছে…')}</p>
  if (!found) return <section className="automation"><p role="alert">{t('This receipt is not available to you.', 'এই রসিদ আপনার জন্য নেই।')} <a href="/me/projects">{t('My projects', 'আমার প্রজেক্ট')}</a></p></section>
  const { account, invoice, payment } = found
  return <section className="automation">
    <title>{'Receipt ' + invoice.number + ' | LogicMaple'}</title>
    <article className="quote-paper">
    <Image src={logo} unoptimized loading="eager" width={480} height={160} alt="LogicMaple — Intelligent and sustainable growth" />
    <h1>{t('Payment receipt', 'পেমেন্ট রসিদ')}</h1>
    {account.gateway !== 'disabled' && <p><strong>{t('Test payment. No real money moved.', 'পরীক্ষামূলক পেমেন্ট। আসল টাকা লেনদেন হয়নি।')}</strong></p>}
    <dl>
      <dt>{t('Project', 'প্রজেক্ট')}</dt><dd>{account.title} · {account.reference}</dd>
      <dt>{t('Invoice', 'ইনভয়েস')}</dt><dd>{invoice.number} · {invoice.title}</dd>
      <dt>{t('Invoice total', 'ইনভয়েসের মোট')}</dt><dd>{money(account.currency, invoice.total)} ({t('tax', 'কর')} {money(account.currency, invoice.tax)})</dd>
      <dt>{t('Received', 'গৃহীত')}</dt><dd>{money(account.currency, payment.amount)} · {new Date(payment.paid!).toLocaleString()}</dd>
      <dt>{t('Payment reference', 'পেমেন্ট রেফারেন্স')}</dt><dd>{payment.id}</dd>
      {payment.refunds.filter(r => r.state === 'refunded').map(r => <div key={r.id}><dt>{t('Refunded', 'ফেরত')}</dt><dd>{money(account.currency, r.amount)} · {r.reason}</dd></div>)}
    </dl>
    </article>
    <p className="row no-print"><button type="button" onClick={() => window.print()}>{t('Print or save as PDF', 'প্রিন্ট বা PDF')}</button><a href={'/me/projects/account?id=' + account.id}>{t('Back to billing', 'বিলে ফিরুন')}</a></p>
  </section>
}
