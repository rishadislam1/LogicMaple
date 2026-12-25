'use client'
import { useCopy } from '../assessments/copy'
import type { Schema } from '../articles/model'

export function ServiceScope({ service, level: Heading = 'h3' }: { service: Schema['ServiceView']; level?: 'h2' | 'h3' }) {
  const t = useCopy()
  const text = t('en', 'bn') === 'bn' ? service.bn : service.en
  return <>
    <Heading>{t('Typical scope', 'সাধারণ কাজের পরিধি')}</Heading><ul>{text.examples.map(x => <li key={x}>{x}</li>)}</ul>
    <Heading>{t('Not included', 'যা অন্তর্ভুক্ত নয়')}</Heading><ul>{text.exclusions.map(x => <li key={x}>{x}</li>)}</ul>
  </>
}
export function Samples({ samples }: { samples: Schema['PublicSample'][] }) {
  const t = useCopy()
  if (!samples.length) return <p>{t('No work samples are published yet. We show client work only with the client’s approval.', 'এখনও কোনো কাজের নমুনা প্রকাশ হয়নি। গ্রাহকের অনুমতি ছাড়া আমরা কাজ দেখাই না।')}</p>
  return <div className="tool-grid">{samples.map(x => <article className="tool-card" key={x.id}>
    <h3>{x.title}</h3><p>{x.summary}</p>
    {x.link && <a href={x.link} rel="noopener noreferrer nofollow" target="_blank">{t('View the work', 'কাজটি দেখুন')}</a>}
  </article>)}</div>
}
