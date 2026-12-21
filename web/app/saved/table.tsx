import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { detail, key, type Detail, type Target, type T, type Schema } from './model'

const Globe = lazy(() => import('./globe').catch(() => ({default:function Unavailable({bn}:{bn:boolean}) {
  return <p>{bn?'উপরের তালিকা ব্যবহার করুন।':'Globe unavailable. Use the list above.'}</p>
}})))

export function Comparison({ targets, bn }: { targets:Target[]; bn:boolean }) {
  const t:T = (a,b) => bn ? b : a
  const [map,toggle] = useState(false)
  const [terms,change] = useState(0)
  const [attempt,retry] = useState(0)
  const selection = JSON.stringify(targets)
  const [result,save] = useState<{id:string; data:Detail[]}>()
  const id = selection + bn + ':' + attempt
  useEffect(() => {
    const controller = new AbortController()
    const items:Target[] = JSON.parse(selection)
    if (items.length >= 2 && items.length <= 6) {
      Promise.all(items.map(item => detail(item,bn?'bn':'en',controller.signal)
        .catch(() => ({title:key(item), failed:true})))).then(data => {
          if (!controller.signal.aborted) save({id,data})
        })
    }
    return () => controller.abort()
  },[selection,bn,attempt,id])
  if (targets.length < 2) return <p>{t('Select two to six items to compare.','তুলনার জন্য দুই থেকে ছয়টি নির্বাচন করুন।')}</p>
  if (result?.id !== id) return <p role="status">{t('Loading comparison…','তুলনা লোড হচ্ছে…')}</p>
  const data = result.data
  const missing = t('Unknown','অজানা')
  const source = (url:string,date:string) => <a href={url} rel="noreferrer" target="_blank">{t('Source','উৎস')} · {date}</a>
  function fee(f:Schema['FeeInput'],i:number) {
    const basis = f.basis.toLowerCase().trim()
    const multiplier = ['year','yearly','annual','per year'].includes(basis) ? 1 :
      ['semester','per semester'].includes(basis) ? terms : 0
    const annual = f.amount != null && multiplier ? (Number(f.amount) * multiplier).toLocaleString(bn?'bn':'en',{maximumFractionDigits:6}) : null
    return <p key={i}>{f.name} · {f.category}<br/>{f.amount == null ? missing : f.currency + ' ' + f.amount} / {f.basis}
      {annual && <><br/>{t('Annual estimate','বার্ষিক অনুমান')} · {f.currency} {annual}</>}
      <br/>{source(f.source.officialSource,f.source.checkedOn)}</p>
  }
  const rows:[string,(d:Detail)=>ReactNode][] = [
    [t('Destination','গন্তব্য'), d => d.country?.name ?? d.code],
    [t('Institution or authority','প্রতিষ্ঠান বা কর্তৃপক্ষ'), d => d.programme?.programme.institution?.name ?? d.country?.facts?.recognitionAuthority],
    [t('Ownership','মালিকানা'), d => d.institution?.facts.ownership],
    [t('Region','অঞ্চল'), d => d.country?.facts?.region],
    [t('Academic year','শিক্ষাবর্ষ'),d => d.award?.cycle ?? d.programme?.programme.year],
    [t('Award provider','প্রদানকারী'),d => d.award?.provider.name],
    [t('Fees','ফি'), d => d.programme?.draft.fees.map(fee)],
    [t('Funding','অর্থায়ন'),d => d.award ? d.award.benefits.map((b,i)=><p key={i}>{b.kind} · {b.coverage} {b.amount} {b.currency} · {b.basis}</p>) :
      d.awards?.map(a => <p key={a.fieldId}>{a.value} · {a.freshness}<br/>{source(a.url,a.checkedOn)} · {a.attribution}</p>)],
    [t('Duration','সময়কাল'),d => d.programme?.draft.durationMonths && d.programme.draft.durationMonths + t(' months',' মাস')],
    [t('Language','ভাষা'), d => d.programme?.draft.language],
    [t('Prerequisites and exceptions','পূর্বশর্ত ও ব্যতিক্রম'),d => d.award ? d.award.conditions.wording : d.programme && [
      ...d.programme.draft.rules,...d.programme.draft.exceptions,...(d.programme.draft.eligibility ?? [])
    ].map((r,i) => <p key={i}>{'category' in r ? r.category : [r.importance,r.scope?.category,
      r.scope?.citizenship && t('Citizenship ','নাগরিকত্ব ') + r.scope.citizenship,
      r.scope?.residence && t('Residence ','বসবাস ') + r.scope.residence,
      r.scope?.qualificationCountry && t('Qualification ','যোগ্যতা ') + r.scope.qualificationCountry].filter(Boolean).join(' · ')}
      {' · '}{r.wording}<br/>{source(r.source.officialSource,r.source.checkedOn)}</p>)],
    [t('Student work rules','শিক্ষার্থীর কাজের নিয়ম'), d => d.country?.facts?.studentWorkRules],
    [t('Application paths','আবেদনের পথ'), d => d.award ? <a href={d.award.applicationUrl} rel="noreferrer">{d.award.call.certainty} · {d.award.call.wording}</a> : d.programme?.draft.intakes.filter(i => !i.successor).flatMap(i =>
      i.rounds.map(r => <p key={r.id}><a href={r.portal} target="_blank" rel="noreferrer">{i.name} · {r.name}</a>
        <br/>{r.category} · {r.closed ? t('Closed','বন্ধ') : r.deadline.wording}</p>))],
    [t('Evidence','প্রমাণ'),d => {
      const p = d.award?.source ?? d.programme?.draft.source, u = d.institution?.facts.evidence, c = d.country?.facts?.evidence
      return (p || u || c) && <>{p && <p>{source(p.officialSource,p.checkedOn)}</p>}{u && <p>{source(u.url,u.checkedOn)}</p>}{c && <p>{source(c.url,c.checkedOn)}</p>}</>
    }],
  ]
  return <section className="comparison">
    <h2>{t('Compare side by side','পাশাপাশি তুলনা')}</h2>
    <p>{t('Current public records. Unknown does not mean free or eligible. Check each fee period, currency and applicant category.',
      'বর্তমান প্রকাশিত তথ্য। অজানা মানে বিনামূল্যে বা যোগ্য নয়। ফি, মুদ্রা ও আবেদনকারীর ধরন যাচাই করুন।')}</p>
    {data.some(d => d.failed) && <button onClick={() => retry(attempt+1)}>{t('Some records unavailable. Retry','কিছু তথ্য নেই। আবার চেষ্টা করুন')}</button>}
    {data.some(d => d.programme) && <label>{t('Semesters per year for estimates only','শুধু অনুমানের জন্য বছরে সেমিস্টার সংখ্যা')}
      <select value={terms} onChange={e => change(Number(e.target.value))}>
        <option value={0}>{t('Keep original periods','মূল সময় রাখুন')}</option>
        {[1,2,3,4].map(n => <option key={n}>{n}</option>)}
      </select></label>}
    <small>{t('Scroll sideways to see all selections.','সব নির্বাচন দেখতে পাশে স্ক্রল করুন।')}</small>
    <div className="compare-scroll" role="region" tabIndex={0} aria-label={t('Comparison table','তুলনা সারণি')}>
      <table><thead><tr><th scope="col">{t('Feature','বিষয়')}</th>
        {data.map((d,i) => <th key={i} scope="col"><a href={'/'+key(targets[i])}>{d.title}</a></th>)}</tr></thead>
        <tbody>{rows.map(([label,cell]) => <tr key={label}><th scope="row">{label}</th>{data.map((d,i) => {
          const value = cell(d)
          return <td key={i}>{value == null || value === '' || Array.isArray(value) && !value.length ? missing : value}</td>
        })}</tr>)}</tbody>
      </table>
    </div>
    <h3>{t('Locations','অবস্থান')}</h3>
    <ul>{data.map((d,i) => <li key={i}>{d.title} · {d.country?.name ?? d.code ?? missing}</li>)}</ul>
    {data.some(d => d.code) && <button aria-expanded={map} onClick={() => toggle(!map)}>
      {map ? t('Hide globe','গ্লোব লুকান') : t('Show 3D globe','থ্রিডি গ্লোব দেখুন')}</button>}
    {map && <Suspense fallback={<p>{t('Loading globe…','গ্লোব লোড হচ্ছে…')}</p>}>
      <Globe codes={[...new Set(data.flatMap(d => d.code ? [d.code] : []))]} bn={bn}/>
    </Suspense>}
  </section>
}
