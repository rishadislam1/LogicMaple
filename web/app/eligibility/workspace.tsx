'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from './client'
import type { components } from '../api/schema'
import { useSettings } from '../store'
import { ApplicantFields } from './fields'
import { programmeId, readAge, readApplicant, type Draft, type Page, type Profile, type Programme } from './model'
import { MatchList } from './results'
import './eligibility.css'

type Assessment = components['schemas']['AssessmentRequest']

export function EligibilityWorkspace({ selected, account = false }: { selected?: string; account?: boolean }) {
  const bn = useSettings().language === 'bn'
  const t = (en: string, local: string) => bn ? local : en
  const [draft, setDraft] = useState<Draft>({ applicant: {}, programme: selected ?? null, stage: 0 })
  const [version, setVersion] = useState<Profile['version']>(null)
  const [ready, setReady] = useState(false)
  const [access, setAccess] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [reset, setReset] = useState(0)
  const [expired, setExpired] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [programme, setProgramme] = useState<Programme>()
  const [results, setResults] = useState<Page>()
  const [last, setLast] = useState<Assessment>()
  const stage = Number(draft.stage ?? 0)

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    const request = account ? api.GET('/v1/admissions/eligibility/profile', { signal }) :
      api.GET('/v1/admissions/eligibility/draft', { signal })
    request.then(({ data, response }) => {
      if (signal.aborted) return
      if (!data) { setAccess(response.status); return }
      const saved = data.draft
      if (saved) setDraft(selected && selected !== saved.programme
        ? { applicant: { ...saved.applicant, category: null, specialization: null }, programme: selected, stage: 0 } : saved)
      if ('version' in data) setVersion(data.version)
      setExpired('expired' in data && data.expired === true)
      setAccess(0)
      setReady(true)
    }).catch(() => { if (!signal.aborted) setAccess(503) })
    return () => controller.abort()
  }, [account, selected, attempt])

  useEffect(() => {
    if (!draft.programme) return
    const controller = new AbortController()
    api.GET('/v1/admissions/programmes/{id}', { params: { path: { id: draft.programme } }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setProgramme(data) })
      .catch(() => { if (!controller.signal.aborted) setProgramme(undefined) })
    return () => controller.abort()
  }, [draft.programme])

  const currentProgramme = programme?.programme.id === draft.programme ? programme : undefined
  const ageRelevant = results?.items.some(item => item.programme === draft.programme && item.ageRelevant)

  async function run(input: Assessment, headers: Awaited<ReturnType<typeof eligibilityHeaders>>) {
    const { data } = await api.POST('/v1/admissions/eligibility/assess', { headers, body: input })
    if (!data) throw Error('assess')
    setResults(data)
    setLast({ ...input, after: null })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? (stage < 2 ? 'next' : account ? 'profile' : 'assess')
    const applicant = readApplicant(form)
    const edited = { ...draft, applicant }
    if (action === 'next') {
      setDraft({ ...edited, stage: stage + 1 })
      setMessage('')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const headers = await eligibilityHeaders()
      if (action === 'assess') {
        await run({ applicant, programme: draft.programme, age: ageRelevant ? readAge(form) : null }, headers)
        setDraft(edited)
      } else if (action === 'browser') {
        const { data } = await api.PUT('/v1/admissions/eligibility/draft', { body: edited, headers })
        if (!data) throw Error('draft')
        setDraft(edited)
        setMessage(t('Draft saved on this browser for seven days.', 'এই ব্রাউজারে খসড়া সাত দিনের জন্য সংরক্ষিত হয়েছে।'))
      } else if (action === 'profile') {
        const { data, response } = await api.PUT('/v1/admissions/eligibility/profile', { body: { draft: edited, expectedVersion: version }, headers })
        if (response.status === 409) { setMessage(t('The saved profile changed. Reload it before saving.', 'সংরক্ষিত প্রোফাইল পরিবর্তিত হয়েছে। সংরক্ষণের আগে আবার লোড করুন।')); return }
        if (!data) throw Error('profile')
        setVersion(data.version)
        setDraft(edited)
        setMessage(t('Private profile saved.', 'ব্যক্তিগত প্রোফাইল সংরক্ষিত হয়েছে।'))
      }
    } catch { setMessage(t('The request could not be completed. Check the values, including the grading scale and currencies.',
      'অনুরোধ সম্পন্ন হয়নি। গ্রেডের স্কেল ও মুদ্রাসহ তথ্য যাচাই করুন।')) }
    finally { setBusy(false) }
  }

  async function remove() {
    if (busy || !confirm(t('Clear the saved assessment?', 'সংরক্ষিত মূল্যায়ন মুছে ফেলবেন?'))) return
    setBusy(true)
    try {
      const headers = await eligibilityHeaders()
      const response = account && version ? (await api.DELETE('/v1/admissions/eligibility/profile', {
        headers, params: { query: { version } },
      })).response : (await api.DELETE('/v1/admissions/eligibility/draft', { headers })).response
      if (!response.ok) throw Error('remove')
      setDraft({ applicant: {}, programme: selected ?? null, stage: 0 })
      setVersion(null)
      setResults(undefined)
      setReset(value => value + 1)
      setMessage(t('Saved assessment cleared.', 'সংরক্ষিত মূল্যায়ন মুছে ফেলা হয়েছে।'))
    } catch { setMessage(t('The saved assessment could not be cleared.', 'সংরক্ষিত মূল্যায়ন মুছে ফেলা যায়নি।')) }
    finally { setBusy(false) }
  }

  async function copy() {
    if (busy) return
    setBusy(true)
    try {
      const { data } = account ? await api.GET('/v1/admissions/eligibility/draft') : await api.GET('/v1/admissions/eligibility/profile')
      if (!data?.draft) { setMessage(t('No draft is available to load.', 'লোড করার মতো খসড়া নেই।')); return }
      setDraft(data.draft)
      setReset(value => value + 1)
      setResults(undefined)
      setMessage(t('Draft loaded into the form. Save explicitly to keep your changes.', 'খসড়া ফরমে লোড হয়েছে। পরিবর্তন রাখতে সংরক্ষণ করুন।'))
    } catch { setMessage(t('The draft could not be loaded.', 'খসড়া লোড করা যায়নি।')) }
    finally { setBusy(false) }
  }

  async function page(after: string) {
    if (!last || busy) return
    setBusy(true)
    try { await run({ ...last, after }, await eligibilityHeaders()) }
    catch { setMessage(t('The next page could not be loaded.', 'পরের পৃষ্ঠা লোড করা যায়নি।')) }
    finally { setBusy(false) }
  }

  return <section className="wrap eligibility" aria-labelledby="eligibility-title">
    <h1 id="eligibility-title">{account ? t('My eligibility profile', 'আমার যোগ্যতার প্রোফাইল') : t('Check programme eligibility', 'প্রোগ্রামের যোগ্যতা যাচাই')}</h1>
    <a href="/tools/grades">{t('Grade and transcript tools','গ্রেড ও ট্রান্সক্রিপ্ট')}</a>
    <p>{t('Compare your details with published entry rules. Verify the result with the institution before applying.',
      'প্রকাশিত ভর্তির নিয়মের সঙ্গে আপনার তথ্য তুলনা করুন। আবেদন করার আগে প্রতিষ্ঠানের কাছে ফল যাচাই করুন।')}</p>
    <p role="status">{busy ? t('Working…', 'কাজ চলছে…') : message || (expired ? t('Your browser draft has expired.', 'ব্রাউজারের খসড়ার মেয়াদ শেষ।') : '')}</p>
    {access ? <div role="alert">
      {access === 401 || access === 403 ? <a href="/auth/sign-in">{t('Sign in with a student account', 'শিক্ষার্থী অ্যাকাউন্ট দিয়ে সাইন ইন করুন')}</a> :
        <><p>{t('Saved details are temporarily unavailable.', 'সংরক্ষিত তথ্য সাময়িকভাবে পাওয়া যাচ্ছে না।')}</p>
          <button className="action" onClick={() => { setAccess(0); setAttempt(value => value + 1) }}>{t('Try again', 'আবার চেষ্টা করুন')}</button></>}
    </div> : !ready ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      {draft.programme && <p>{currentProgramme?.programme.title ?? t('Selected programme', 'নির্বাচিত প্রোগ্রাম')}{' · '}
        <button className="eligibility-text" type="button" onClick={() => {
          setDraft({ ...draft, programme: null, applicant: { ...draft.applicant, category: null, specialization: null } })
          setResults(undefined); setReset(value => value + 1)
        }}>{t('Assess the catalogue instead', 'ক্যাটালগ মূল্যায়ন করুন')}</button></p>}
      <form key={reset + ':' + (currentProgramme?.programme.id ?? '')} onSubmit={submit} autoComplete="off" className="eligibility-form">
        <ApplicantFields applicant={draft.applicant} programme={currentProgramme} stage={stage} ageRelevant={ageRelevant} t={t} bn={bn}/>
        <div className="eligibility-actions">
          {stage > 0 && <button type="button" disabled={busy} onClick={event => {
            const form = event.currentTarget.form
            if (form) setDraft({ ...draft, applicant: readApplicant(form), stage: stage - 1 })
          }}>{t('Back', 'পেছনে')}</button>}
          {stage < 2 && <button type="submit" value="next" className="action" disabled={busy}>{t('Continue', 'এগিয়ে যান')}</button>}
          {stage === 2 && <button type="submit" value="assess" className="action" disabled={busy}>{t('Run assessment', 'মূল্যায়ন চালান')}</button>}
          <button type="submit" value={account ? 'profile' : 'browser'} disabled={busy}>
            {account ? t('Save private profile', 'ব্যক্তিগত প্রোফাইল সংরক্ষণ') : t('Save on this browser', 'এই ব্রাউজারে সংরক্ষণ')}
          </button>
        </div>
      </form>
      <div className="eligibility-actions">
        {(!account || version) && <button className="eligibility-text" type="button" disabled={busy} onClick={() => void remove()}>{
          account ? t('Clear saved profile', 'সংরক্ষিত প্রোফাইল মুছুন') : t('Clear browser draft', 'ব্রাউজারের খসড়া মুছুন')}</button>}
        <button className="eligibility-text" type="button" disabled={busy} onClick={() => void copy()}>{account ?
          t('Load browser draft', 'ব্রাউজারের খসড়া লোড করুন') : t('Load my private profile', 'আমার ব্যক্তিগত প্রোফাইল লোড করুন')}</button>
        {account ? <a href="/tools/eligibility">{t('Open guest assessment', 'অতিথি মূল্যায়ন খুলুন')}</a> :
          <a href="/me/profile">{t('Manage a private account profile', 'ব্যক্তিগত অ্যাকাউন্ট প্রোফাইল পরিচালনা করুন')}</a>}
        <a href="/search?kind=programmes">{t('Find a specific programme', 'নির্দিষ্ট প্রোগ্রাম খুঁজুন')}</a>
      </div>
    </>}
    {results && <section className="eligibility-results" aria-labelledby="assessment-results">
      <h2 id="assessment-results">{t('Assessment results', 'মূল্যায়নের ফলাফল')}</h2>
      {!results.items.some(item => item.status === 'matched') && <p>{t('No matched programmes in these results.', 'এই ফলাফলে কোনো প্রোগ্রাম মেলেনি।')}</p>}
      <MatchList matches={results.items} t={t}/>
      {!draft.programme && results.items.filter(item => item.ageRelevant && programmeId(item.programme)).map(item =>
        <button className="eligibility-text link-age" type="button" disabled={busy} key={item.programme} onClick={() => {
          if (!last) return
          const applicant = { ...last.applicant, specialization: null }
          setDraft({ applicant, programme: item.programme, stage: 2 }); setReset(value => value + 1)
        }}>{t('Check age-sensitive rules for', 'বয়স-সংক্রান্ত নিয়ম যাচাই করুন')} {item.title}</button>)}
      {results.next && <button className="action" disabled={busy} onClick={() => void page(results.next!)}>{t('Assess more programmes', 'আরও প্রোগ্রাম মূল্যায়ন করুন')}</button>}
    </section>}
  </section>
}
