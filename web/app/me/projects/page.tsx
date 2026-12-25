'use client'
import { useEffect, useState } from 'react'
import { api, eligibilityHeaders } from '../../eligibility/client'
import type { Schema } from '../../articles/model'
import { useStudioCopy } from '../../services/copy'
import '../../store/tools/tools.css'

export default function Page() {
  const { t, type, state, problem } = useStudioCopy()
  const [items, setItems] = useState<Schema['BriefView'][]>()
  const [projects, setProjects] = useState<Schema['ProjectSummary'][]>([])
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, bump] = useState(0)
  useEffect(() => {
    api.GET('/v1/studio/briefs', { cache: 'no-store' }).then(r => {
      if (r.data) setItems(r.data)
      else say(r.response.status === 401 ? 'signin' : 'offline')
    }).catch(() => say('offline'))
    api.GET('/v1/studio/projects', { cache: 'no-store' }).then(r => setProjects(r.data ?? [])).catch(() => say('offline'))
  }, [version])
  async function withdraw(x: Schema['BriefView']) {
    if (!window.confirm(t('Withdraw this enquiry? Its details and files are removed.', 'প্রত্যাহার করবেন? তথ্য ও ফাইল মুছে যাবে।'))) return
    setBusy(true); say('')
    try {
      const r = await api.POST('/v1/studio/briefs/{id}/withdraw', { headers: await eligibilityHeaders(), params: { path: { id: x.id } }, body: { revision: Number(x.revision) } })
      if (!r.data) say(problem(r.error))
      bump(v => v + 1)
    } catch { say('offline') } finally { setBusy(false) }
  }
  const title = t('My project enquiries', 'আমার প্রজেক্ট অনুরোধ')
  return <section className="automation">
    <title>{title + ' | LogicMaple'}</title>
    <nav className="row"><a href="/services">{t('Studio services', 'স্টুডিও সেবা')}</a><a href="/services/request">{t('New enquiry', 'নতুন অনুরোধ')}</a></nav>
    <h1>{title}</h1>
    <p role="status">{message === 'signin' ? <a href="/auth/sign-in">{t('Sign in to see your enquiries', 'সাইন ইন করুন')}</a> : message === 'offline' ? t('Could not load. Reload the page.', 'লোড হয়নি।') : message}</p>
    {!!projects.length && <><h2>{t('Projects', 'প্রজেক্ট')}</h2>{projects.map(x => <article className="tool-card" key={x.id}>
      <a href={'/me/projects/workspace?id=' + x.id}>{x.title} · {x.reference}</a>
      <span>{x.done}/{x.milestones} {t('milestones approved', 'মাইলস্টোন অনুমোদিত')}{x.nextDue && ' · ' + t('next', 'পরবর্তী') + ' ' + x.nextDue}{x.late && <strong> · {t('Late', 'বিলম্বিত')}</strong>}</span>
    </article>)}<h2>{t('Enquiries', 'অনুরোধ')}</h2></>}
    {!items ? !message && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !items.length ? <p>{t('You have not written an enquiry yet.', 'এখনও কোনো অনুরোধ নেই।')}</p> :
      items.map(x => <article className="tool-card" key={x.id}>
        <h2>{x.enquiry?.projectType ? type(x.enquiry.projectType) : t('Project', 'প্রজেক্ট')} · {x.reference}</h2>
        <p>{state(x.state)} · {new Date(x.updated).toLocaleDateString()}</p>
        {x.enquiry?.goal && <p>{x.enquiry.goal}</p>}
        {x.message && <p role="note"><strong>{t('From LogicMaple', 'LogicMaple থেকে')}:</strong> {x.message}</p>}
        <div className="row">
          {(x.state === 'draft' || x.state === 'needs-info') && <a href={'/services/request?id=' + x.id}>{x.state === 'draft' ? t('Continue draft', 'খসড়া চালিয়ে যান') : t('Answer and resend', 'উত্তর দিন')}</a>}
          {!['draft', 'withdrawn'].includes(x.state) && <a href={'/me/projects/quotes?brief=' + x.id}>{t('Quotes', 'কোটেশন')}<span className="sr-only"> {x.reference}</span></a>}
          {!['declined', 'withdrawn', 'accepted'].includes(x.state) && <button disabled={busy} onClick={() => withdraw(x)}>{t('Withdraw', 'প্রত্যাহার')}</button>}
        </div>
      </article>)}
  </section>
}
