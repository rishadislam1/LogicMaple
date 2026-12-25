'use client'
import Image from 'next/image'
import logo from '../../../src/assets/images/LogicMaple-3D.png'
import type { Schema } from '../articles/model'
import { money, quoteState, useStudioCopy } from './copy'
import './quote.css'

export function QuoteDocument({ quote }: { quote: Schema['QuoteView'] }) {
  const { t } = useStudioCopy()
  const q = quote.terms
  const heading = 'quote-' + quote.id
  return <article className="quote-paper" aria-labelledby={heading}>
    <Image src={logo} unoptimized loading="eager" width={480} height={160} alt="LogicMaple — Intelligent and sustainable growth" />
    <h2 id={heading}>{q.title}</h2>
    <p><strong>{t('Quote', 'কোটেশন')} {quote.reference} · {t('version', 'সংস্করণ')} {quote.number}</strong><br />
      {t('Status', 'অবস্থা')}: {quoteState(quote.state, t)}<br />
      {t('Valid until the end of', 'মেয়াদ')} {q.validUntil} ({q.zone})<br />
      {t('Work period', 'কাজের সময়')}: {q.starts} – {q.delivers} · {t('Revision rounds included', 'সংশোধন রাউন্ড')}: {q.revisions}</p>
    <h3>{t('Deliverables', 'যা দেওয়া হবে')}</h3><ul>{q.deliverables.map((x, i) => <li key={i}>{x}</li>)}</ul>
    <h3>{t('Not included', 'যা অন্তর্ভুক্ত নয়')}</h3><ul>{q.exclusions.map((x, i) => <li key={i}>{x}</li>)}</ul>
    <h3>{t('Milestones and payment schedule', 'মাইলস্টোন ও পেমেন্ট সূচি')}</h3>
    <table><thead><tr><th scope="col">{t('Milestone', 'মাইলস্টোন')}</th><th scope="col">{t('Payment due', 'পরিশোধের তারিখ')}</th><th scope="col" className="amount">{t('Amount before tax', 'কর ছাড়া')}</th></tr></thead>
      <tbody>{q.milestones.map((m, i) => <tr key={i}><td>{m.title}</td><td>{m.paymentDue}</td><td className="amount">{money(q.currency, m.amount)}</td></tr>)}</tbody>
      <tfoot><tr><th scope="row" colSpan={2}>{t('Subtotal', 'উপমোট')}</th><td className="amount">{money(q.currency, q.subtotal)}</td></tr>
        <tr><th scope="row" colSpan={2}>{t('Tax', 'কর')} {q.taxPercent}%</th><td className="amount">{money(q.currency, q.tax)}</td></tr>
        <tr><th scope="row" colSpan={2}>{t('Total', 'মোট')}</th><td className="amount"><strong>{money(q.currency, q.total)}</strong></td></tr></tfoot></table>
    {q.handoverAfterPayment && <p><strong>{t('Release condition: repository access and hosting are handed over after full payment.', 'শর্ত: পূর্ণ পরিশোধের পর রিপোজিটরি ও হোস্টিং হস্তান্তর করা হবে।')}</strong></p>}
    <p><small>{t('Tax on each payment is charged at the same rate. Content fingerprint', 'প্রতিটি পেমেন্টে একই হারে কর। ফিঙ্গারপ্রিন্ট')}: <code style={{ overflowWrap: 'anywhere' }}>{quote.hash}</code></small></p>
  </article>
}
