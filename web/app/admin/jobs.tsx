'use client'

import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { linkText, realtime, useJobsQuery, useRealtime, useReplayMutation } from '../realtime'

const states: Record<string, [string, string]> = {
  pending: ['Pending', 'অপেক্ষমাণ'], running: ['Running', 'চলছে'], retrying: ['Retrying', 'আবার চেষ্টা'],
  completed: ['Completed', 'সম্পন্ন'], failed: ['Failed', 'ব্যর্থ'],
}

export default function JobMonitor({ bn }: { bn: boolean }) {
  const t = (en: string, bangla: string) => bn ? bangla : en
  const dispatch = useDispatch()
  const { links } = useRealtime()
  const { data, error, isLoading, isFetching, refetch } = useJobsQuery()
  const [replay, replaying] = useReplayMutation()
  const [message, say] = useState('')
  useEffect(() => {
    dispatch(realtime.actions.watchJobs())
    return () => { dispatch(realtime.actions.unwatchJobs()) }
  }, [dispatch])
  const number = (value: number) => value.toLocaleString(bn ? 'bn' : 'en')
  const when = (value: string) => new Date(value).toLocaleString(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
  async function retry(key: string) {
    if (replaying.isLoading || !confirm(t('Queue this failed job again?', 'এই ব্যর্থ কাজটি আবার চালাবেন?') + ' · ' + key)) return
    const result = await replay(key)
    say('error' in result
      ? result.error === 'denied' ? t('Access denied.', 'অনুমতি নেই।') : t('Replay was not accepted. Refresh and check the job.', 'আবার চালানো গেল না। রিফ্রেশ করে দেখুন।')
      : t('Job queued again', 'কাজটি আবার সারিতে আছে'))
  }
  if (error) return <div role="alert">
    {error === 'session' ? <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a>
      : error === 'denied' ? t('Access denied. Job monitoring needs a data steward, administrator or owner role with MFA.', 'অনুমতি নেই। এর জন্য এমএফএ-সহ ডেটা স্টুয়ার্ড, প্রশাসক বা মালিকের ভূমিকা দরকার।')
      : <button onClick={() => refetch()}>{t('Retry', 'আবার চেষ্টা করুন')}</button>}
  </div>
  return <section className="jobs" aria-busy={isFetching}>
    <p className="live" data-state={links.jobs}>{linkText(links.jobs, bn)}</p>
    <div role="status">{replaying.isLoading ? t('Saving…', 'সংরক্ষণ চলছে…') : message}</div>
    {isLoading || !data ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      <div className="metrics jobs">{(['pending', 'running', 'completed', 'failed'] as const).map(key =>
        <div key={key}><span>{states[key][bn ? 1 : 0]}</span><strong>{number(data[key])}</strong></div>)}</div>
      <h2>{t('Recent background jobs', 'সাম্প্রতিক কাজ')}</h2>
      {data.recent.length === 0 ? <p>{t('No background jobs recorded yet.', 'এখনও কোনো কাজ নেই।')}</p> :
        <ul>{data.recent.map(job => <li key={job.key}>
          <div><strong>{job.key}</strong>
            <div>{job.kind} · {t('attempts', 'চেষ্টা')} {number(job.attempts)}{job.replays > 0 && ` · ${t('replays', 'পুনরায়')} ${number(job.replays)}`}
              {' · '}{job.finished ? when(job.finished) : t('due', 'নির্ধারিত') + ' ' + when(job.due)}</div>
            {job.error && <div>{t('Last error', 'শেষ ত্রুটি')}: <code>{job.error}</code></div>}
          </div>
          <span className="state" data-state={job.state}>{states[job.state]?.[bn ? 1 : 0] ?? job.state}</span>
          {job.state === 'failed' && <button disabled={replaying.isLoading} onClick={() => retry(job.key)}>{t('Replay', 'আবার চালান')}</button>}
        </li>)}</ul>}
    </>}
  </section>
}
