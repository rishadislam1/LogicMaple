'use client'
import { useEffect, useState } from 'react'
import { api } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { useStudioCopy } from '../../../services/copy'
import '../../../store/tools/tools.css'

// Weeks start on Monday.
function week(date: string) {
  const day = new Date(date + 'T00:00:00Z')
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7)
  return day.toISOString().slice(0, 10)
}

export default function Page() {
  const { t } = useStudioCopy()
  const [items, setItems] = useState<Schema['WorkItem'][]>()
  const [late, setLate] = useState(false)
  const [message, say] = useState('')
  useEffect(() => {
    api.GET('/v1/studio/projects/work', { cache: 'no-store', params: { query: { late } } }).then(r => {
      if (r.data) setItems(r.data)
      else say(r.response.status === 401 || r.response.status === 403 ? 'denied' : 'offline')
    }).catch(() => say('offline'))
  }, [late])
  if (message === 'denied') return <main className="automation"><p role="alert">{t('Project staff access with MFA is required.', 'MFA সহ কর্মী প্রবেশ প্রয়োজন।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p></main>
  const weeks = [...new Set(items?.map(x => week(x.target)))].sort()
  return <main className="automation">
    <title>Work calendar | LogicMaple admin</title>
    <nav className="row"><a href="/admin/studio">{t('Studio enquiries', 'স্টুডিও অনুরোধ')}</a><a href="/me/projects">{t('My projects', 'আমার প্রজেক্ট')}</a></nav>
    <h1>{t('Work calendar', 'কাজের ক্যালেন্ডার')}</h1>
    <p role="status">{message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : ''}</p>
    <label className="row"><input type="checkbox" checked={late} onChange={e => { setItems(undefined); setLate(e.target.checked) }} /> {t('Late work only', 'শুধু বিলম্বিত')}</label>
    {!items ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : !items.length ? <p>{t('No open milestones.', 'কোনো খোলা মাইলস্টোন নেই।')}</p> : weeks.map(start => {
      const rows = items.filter(x => week(x.target) === start)
      // Load per developer in the week; unassigned work is counted on its own.
      const load = new Map<string, number>()
      for (const row of rows) for (const person of row.people.length ? row.people : [t('No developer', 'ডেভেলপার নেই')]) load.set(person, (load.get(person) ?? 0) + 1)
      return <section key={start}>
        <h2>{t('Week of', 'সপ্তাহ')} {start}</h2>
        <p>{t('Open milestones per person', 'প্রতি জনের খোলা কাজ')}: {[...load].map(([person, n]) => person + ' ' + n).join(' · ')}</p>
        {rows.map(x => <article className="tool-card" key={x.milestone}>
          <a href={'/me/projects/workspace?id=' + x.project}>{x.title} · {x.name}</a>
          <span>{x.target}{x.late && <strong> · {t('Late', 'বিলম্বিত')}</strong>} · {x.state}{x.blocked && ' · ' + t('waiting on an earlier milestone', 'আগের কাজের অপেক্ষায়')}</span>
        </article>)}
      </section>
    })}
  </main>
}
