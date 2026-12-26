'use client'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../../eligibility/client'
import type { Schema } from '../../articles/model'
import { useStudioCopy } from '../../services/copy'
import '../../store/tools/tools.css'

type View = 'analytics' | 'search' | 'privacy' | 'health' | 'exports'
const areas: Record<string, [string, string]> = {
  sales: ['Sales', 'বিক্রয়'], 'course-sales': ['Course sales', 'কোর্স বিক্রয়'], 'bundle-sales': ['Bundle sales', 'বান্ডল বিক্রয়'],
  'tool-sales': ['Tool sales', 'টুল বিক্রয়'], conversion: ['Checkout conversion', 'চেকআউট রূপান্তর'],
  'studio-money': ['Studio: accepted and collected', 'স্টুডিও: অনুমোদিত ও আদায়'], 'studio-pipeline': ['Studio pipeline', 'স্টুডিও পাইপলাইন'],
  downloads: ['Downloads and licences', 'ডাউনলোড ও লাইসেন্স'], support: ['Support inbox', 'সাপোর্ট ইনবক্স'], moderation: ['Moderation', 'মডারেশন'],
  engagement: ['Engagement', 'সম্পৃক্ততা'], completion: ['Course completion', 'কোর্স সমাপ্তি'], content: ['Content freshness', 'কনটেন্টের বয়স'],
  coverage: ['Country coverage', 'দেশভিত্তিক কভারেজ'], imports: ['Import health', 'ইম্পোর্টের অবস্থা'], errors: ['Data error reports', 'তথ্যের ত্রুটি রিপোর্ট'],
  'search-gaps': ['Searches without results', 'ফলাফলহীন অনুসন্ধান'], consent: ['Consent', 'সম্মতি']
}
const pages: [View, string, string, string][] = [
  ['analytics', 'analytics', 'Reports', 'রিপোর্ট'], ['search', 'search', 'Search gaps', 'অনুসন্ধানের ঘাটতি'],
  ['privacy', 'privacy', 'Data requests', 'তথ্য অনুরোধ'], ['health', 'health', 'System', 'সিস্টেম'], ['exports', 'audit-exports', 'Export log', 'এক্সপোর্ট লগ']
]
const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10)
const failure = (status: number) => status === 401 || status === 403 ? 'denied' : status === 400 ? 'range' : status === 409 ? 'changed' : 'offline'

export default function Operations({ view }: { view: View }) {
  const { t } = useStudioCopy()
  const [filter, setFilter] = useState({ from: day(29), to: day(0), area: '' })
  const [report, setReport] = useState<Schema['OperationsReport']>()
  const [requests, setRequests] = useState<Schema['DataRequestView'][]>()
  const [settings, setSettings] = useState<Schema['SystemSetting'][]>()
  const [exports, setExports] = useState<Schema['ExportEntry'][]>()
  const [state, setState] = useState('open')
  const [problem, fail] = useState('')
  const [busy, wait] = useState(false)

  const load = useCallback(() => {
    const done = <T,>(set: (x: T) => void) => (r: { data?: T; response: Response }) => {
      if (r.data) { set(r.data); fail('') } else fail(failure(r.response.status))
    }
    const request = view === 'privacy' ? api.GET('/v1/operations/admin/requests', { params: { query: state ? { state } : {} }, cache: 'no-store' }).then(done(setRequests))
      : view === 'health' ? api.GET('/v1/operations/admin/system', { cache: 'no-store' }).then(done(setSettings))
        : view === 'exports' ? api.GET('/v1/operations/admin/exports', { cache: 'no-store' }).then(done(setExports))
          : api.GET('/v1/operations/report', {
              params: { query: { from: filter.from, to: filter.to, ...view === 'search' ? { area: 'search-gaps' } : filter.area ? { area: filter.area } : {} } },
              cache: 'no-store'
            }).then(done(setReport))
    request.catch(() => fail('offline'))
  }, [view, filter, state])
  useEffect(load, [load])

  async function resolve(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault()
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
    wait(true)
    try {
      const token = await api.GET('/v1/auth/csrf')
      if (!token.data) return fail(failure(token.response.status))
      const { response } = await api.POST('/v1/operations/admin/requests/{id}', {
        params: { path: { id } }, headers: { 'X-CSRF': token.data.token },
        body: { state: String(form.get('outcome')), note: String(form.get('note')) }
      })
      if (response.ok) load(); else fail(failure(response.status))
    } catch { fail('offline') } finally { wait(false) }
  }

  const name = (area: string) => areas[area] ? t(...areas[area]) : area
  const title = pages.find(x => x[0] === view)!
  const shown = report?.areas.filter(x => view === 'search' ? x.area === 'search-gaps'
    : x.area !== 'search-gaps' && (!filter.area || x.area === filter.area))
  return <section className="automation">
    <title>{`${title[2]} | LogicMaple admin`}</title>
    <nav className="row" aria-label={t('Operations', 'পরিচালনা')}>
      <a href="/admin">LogicMaple admin</a>
      {pages.map(x => <a key={x[0]} href={'/admin/operations/' + x[1]} aria-current={x[0] === view ? 'page' : undefined}>{t(x[2], x[3])}</a>)}
      <a href="/admin/access/audit">{t('Audit log', 'পরিবর্তনের ইতিহাস')}</a>
      <a href="/admin/operations/jobs">{t('Jobs', 'কাজ')}</a>
      <a href="/admin/access/flags">{t('Feature flags', 'ফিচার নিয়ন্ত্রণ')}</a>
    </nav>
    <h1>{t(title[2], title[3])}</h1>
    {problem === 'denied' ? <p role="alert">{t('Your role cannot open this. Staff sign-in with MFA is required.', 'আপনার ভূমিকায় এটি খোলা যাবে না। MFA সহ কর্মী সাইন-ইন প্রয়োজন।')}</p> : <>
      {problem && <p role="alert">{problem === 'range' ? t('Choose a range of up to one year.', 'সর্বোচ্চ এক বছরের সময়সীমা বাছুন।')
        : problem === 'changed' ? t('Someone else already resolved this.', 'অন্য কেউ আগেই এটি সমাধান করেছেন।') : t('Could not load.', 'লোড হয়নি।')} <button onClick={load}>{t('Retry', 'আবার চেষ্টা')}</button></p>}

      {(view === 'analytics' || view === 'search') && <>
        <form className="row" onSubmit={e => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          setReport(undefined)
          setFilter({ from: String(f.get('from')), to: String(f.get('to')), area: String(f.get('area') ?? '') })
        }}>
          <label>{t('From', 'শুরু')} <input type="date" name="from" defaultValue={filter.from} required /></label>
          <label>{t('To', 'শেষ')} <input type="date" name="to" defaultValue={filter.to} required /></label>
          {view === 'analytics' && <label>{t('Area', 'বিভাগ')} <select name="area" defaultValue={filter.area}>
            <option value="">{t('All I can see', 'যা দেখতে পারি')}</option>
            {report?.areas.filter(x => x.area !== 'search-gaps').map(x => <option key={x.area} value={x.area}>{name(x.area)}</option>)}
          </select></label>}
          <button>{t('Show', 'দেখান')}</button>
        </form>
        <p>{view === 'search'
          ? t('Counted only for members who allowed analytics. Numbers, addresses and other symbols are never stored.', 'শুধু অ্যানালিটিক্সে সম্মত সদস্যদের জন্য গণনা হয়। সংখ্যা, ঠিকানা বা অন্য চিহ্ন সংরক্ষণ হয় না।')
          : t('Dates are UTC. Money is shown per currency and is never converted. An accepted quote is a commitment, not cash collected. Visitor traffic is not tracked.', 'তারিখ UTC। অর্থ মুদ্রা অনুযায়ী দেখানো হয়, রূপান্তর হয় না। অনুমোদিত কোটেশন আদায়কৃত অর্থ নয়। ভিজিটর ট্রাফিক ট্র্যাক করা হয় না।')}</p>
        {!shown ? !problem && <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : shown.map(info => {
          const rows = report!.rows.filter(x => x.area === info.area)
          return <article key={info.area}>
            <h2>{name(info.area)}</h2>
            {!rows.length ? <p>{t('Nothing recorded for this range.', 'এই সময়ে কিছু নেই।')}</p> : <table>
              <thead><tr><th scope="col">{t('Measure', 'পরিমাপ')}</th><th scope="col">{t('Detail', 'বিবরণ')}</th><th scope="col">{t('Value', 'মান')}</th></tr></thead>
              <tbody>{rows.map(x => <tr key={x.metric + x.detail}><td>{x.metric}</td><td>{x.detail}</td><td>{Number(x.value)}</td></tr>)}</tbody>
            </table>}
            <p className="row">
              <a href={`/api/v1/operations/export?area=${info.area}&from=${report!.from}&to=${report!.to}`} download aria-label={t('Export CSV', 'CSV এক্সপোর্ট') + ': ' + name(info.area)}>{t('Export CSV', 'CSV এক্সপোর্ট')}</a>
              {info.link && <a href={info.link} aria-label={t('Open records', 'রেকর্ড খুলুন') + ': ' + name(info.area)}>{t('Open records', 'রেকর্ড খুলুন')}</a>}
            </p>
          </article>
        })}
      </>}

      {view === 'privacy' && <>
        <label className="row">{t('Status', 'অবস্থা')} <select value={state} onChange={e => { setRequests(undefined); setState(e.target.value) }}>
          <option value="open">{t('Open', 'খোলা')}</option><option value="completed">{t('Completed', 'সম্পন্ন')}</option>
          <option value="declined">{t('Declined', 'প্রত্যাখ্যাত')}</option><option value="">{t('All', 'সব')}</option>
        </select></label>
        <p>{t('Recording an outcome here does not copy or delete anything. Do the work first, then say what was done.', 'এখানে ফলাফল লিখলে কিছু কপি বা মুছে যায় না। আগে কাজটি করুন, তারপর কী করা হলো লিখুন।')}</p>
        {!requests ? !problem && <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : !requests.length ? <p>{t('No requests.', 'কোনো অনুরোধ নেই।')}</p> : requests.map(x => <article key={x.id}>
          <h2>{x.kind === 'export' ? t('Copy of data', 'তথ্যের কপি') : t('Account deletion', 'অ্যাকাউন্ট মুছে ফেলা')} · {x.email}</h2>
          <p>{x.state} · {x.created.slice(0, 10)}{x.note && ' · ' + x.note}</p>
          {x.state === 'open' && <form className="row" onSubmit={e => resolve(e, x.id)}>
            <label>{t('What was done', 'কী করা হলো')} <input name="note" required maxLength={500} /></label>
            <button name="outcome" value="completed" disabled={busy}>{t('Mark completed', 'সম্পন্ন করুন')}</button>
            <button name="outcome" value="declined" disabled={busy}>{t('Decline', 'প্রত্যাখ্যান')}</button>
          </form>}
        </article>)}
      </>}

      {view === 'health' && (!settings ? !problem && <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : <table>
        <thead><tr><th scope="col">{t('Setting', 'সেটিং')}</th><th scope="col">{t('State', 'অবস্থা')}</th></tr></thead>
        <tbody>{settings.map(x => <tr key={x.name}><td>{x.name}</td><td>{x.value}</td></tr>)}</tbody>
      </table>)}

      {view === 'exports' && (!exports ? !problem && <p role="status">{t('Loading…', 'লোড হচ্ছে…')}</p> : !exports.length ? <p>{t('Nothing has been exported.', 'কিছু এক্সপোর্ট হয়নি।')}</p> : <table>
        <thead><tr><th scope="col">{t('When', 'কখন')}</th><th scope="col">{t('Member', 'সদস্য')}</th><th scope="col">{t('Export', 'এক্সপোর্ট')}</th></tr></thead>
        <tbody>{exports.map(x => <tr key={x.at + x.member}><td>{x.at.slice(0, 16).replace('T', ' ')}</td><td>{x.member}</td><td>{x.action}</td></tr>)}</tbody>
      </table>)}
    </>}
  </section>
}
