'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from './client'
import type { components } from '../api/schema'
import { ApplicantFields } from './fields'
import { MatchList } from './results'
import { readAge, readApplicant, type Match, type Programme } from './model'
import './eligibility.css'

type Publication = components['schemas']['EligibilityPublication']

export function RuleSimulator({ programme, bn }: { programme: Programme; bn: boolean }) {
  const t = (en: string, local: string) => bn ? local : en
  const id = programme.programme.id
  const [open, setOpen] = useState(false)
  const [history, setHistory] = useState<Publication[]>()
  const [historyError, setHistoryError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [selected, select] = useState(programme)
  const [result, setResult] = useState<Match>()
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    api.GET('/v1/admissions/admin/programmes/{id}/publications', { params: { path: { id } }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) { setHistory(data); setHistoryError(!data) } })
      .catch(() => { if (!controller.signal.aborted) setHistoryError(true) })
    return () => controller.abort()
  }, [id, open, attempt])

  async function more(before: number) {
    setBusy(true)
    try {
      const { data } = await api.GET('/v1/admissions/admin/programmes/{id}/publications', { params: { path: { id }, query: { before } } })
      if (!data) throw Error('history')
      setHistory(previous => [...(previous ?? []), ...data])
      if (data.length < 25) setMessage(t('All available revisions are shown.', 'সব উপলব্ধ সংস্করণ দেখানো হয়েছে।'))
    } catch { setMessage(t('History could not be loaded.', 'ইতিহাস লোড করা যায়নি।')) }
    finally { setBusy(false) }
  }

  async function change(revision: number) {
    if (busy) return
    setBusy(true)
    setResult(undefined)
    try {
      const { data } = await api.GET('/v1/admissions/admin/programmes/{id}', { params: { path: { id }, query: { revision } } })
      if (!data) throw Error('revision')
      select(data)
    } catch { setMessage(t('Revision could not be loaded.', 'সংস্করণ লোড করা যায়নি।')) }
    finally { setBusy(false) }
  }

  async function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const body = { applicant: readApplicant(form), age: readAge(form), revision: Number(selected.programme.revision) }
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.POST('/v1/admissions/admin/programmes/{id}/simulate', {
        params: { path: { id } }, headers: await eligibilityHeaders(), body,
      })
      if (!data) throw Error('simulation')
      setResult(data)
    } catch { setMessage(t('Simulation failed. Check the applicant values and selected revision.', 'সিমুলেশন ব্যর্থ হয়েছে। আবেদনকারীর তথ্য ও সংস্করণ যাচাই করুন।')) }
    finally { setBusy(false) }
  }

  const last = history?.at(-1)
  const ageRule = selected.draft.eligibility?.some(rule => rule.metric === 'age')
  const actions: Record<string, string> = { draft: t('Draft', 'খসড়া'), publish: t('Published', 'প্রকাশিত'), archive: t('Archived', 'আর্কাইভ করা') }
  return <details className="rule-simulator" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t('Eligibility simulator and publish history', 'যোগ্যতা সিমুলেটর ও প্রকাশের ইতিহাস')}</summary>
    <p>{t('Use sample applicant details to evaluate a saved programme revision.',
      'সংরক্ষিত প্রোগ্রাম সংস্করণ যাচাই করতে নমুনা আবেদনকারীর তথ্য ব্যবহার করুন।')}</p>
    <p role="status">{busy ? t('Working…', 'কাজ চলছে…') : message}</p>
    {historyError ? <p role="alert">{t('Publish history unavailable.', 'প্রকাশের ইতিহাস অনুপলব্ধ।')}{' '}
      <button onClick={() => setAttempt(value => value + 1)}>{t('Retry', 'আবার চেষ্টা করুন')}</button></p> : history?.length ? <>
      <label className="rule-history">{t('Revision and publication status', 'সংস্করণ ও প্রকাশের অবস্থা')}
        <select aria-label={t('Simulation revision', 'সিমুলেশন সংস্করণ')} value={selected.programme.revision} disabled={busy}
          onChange={event => void change(Number(event.target.value))}>
          {!history.some(entry => Number(entry.revision) === Number(selected.programme.revision)) && <option value={selected.programme.revision}>{selected.programme.revision}</option>}
          {history.map(entry => <option key={entry.revision} value={entry.revision}>
            {entry.revision} · {actions[entry.action] ?? entry.action} · {entry.at.slice(0, 10)}{entry.current ? ` · ${t('Current public revision', 'বর্তমান প্রকাশিত সংস্করণ')}` : ''}
          </option>)}
        </select>
      </label>
      {history.length % 25 === 0 && last && <button disabled={busy || message === t('All available revisions are shown.', 'সব উপলব্ধ সংস্করণ দেখানো হয়েছে।')}
        onClick={() => void more(Number(last.revision))}>{t('Older revisions', 'পুরোনো সংস্করণ')}</button>}
    </> : open && <p>{t('Loading publish history…', 'প্রকাশের ইতিহাস লোড হচ্ছে…')}</p>}
    <form className="eligibility-form" key={selected.programme.revision} onSubmit={simulate} autoComplete="off">
      <ApplicantFields applicant={{}} programme={selected} ageRelevant={ageRule} t={t} bn={bn}/>
      <button className="action" disabled={busy}>{t('Simulate saved revision', 'সংরক্ষিত সংস্করণ সিমুলেট করুন')}</button>
    </form>
    {result && <MatchList matches={[result]} simulator t={t}/>}
  </details>
}
