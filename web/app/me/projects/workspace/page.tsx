'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, eligibilityHeaders } from '../../../eligibility/client'
import type { Schema } from '../../../articles/model'
import { money, useStudioCopy } from '../../../services/copy'
import { useProjectSignals } from '../../../services/live'
import '../../../store/tools/tools.css'

type Workspace = Schema['ProjectWorkspace']

export default function Page() {
  const { t, problem } = useStudioCopy()
  const [id, setId] = useState('')
  const [data, setData] = useState<Workspace>()
  const [message, say] = useState('')
  const [busy, setBusy] = useState(false)
  // Retrying a lost send reuses the same identifier.
  const pending = useRef<{ text: string; id: string }>({ text: '', id: '' })
  const load = useCallback(() => {
    const wanted = new URLSearchParams(window.location.search).get('id') ?? ''
    api.GET('/v1/studio/projects/{id}', { cache: 'no-store', params: { path: { id: wanted } } }).then(r => {
      setId(wanted)
      if (r.data) setData(r.data)
      else {
        // Lost access removes what was on screen.
        setData(undefined)
        say(r.response.status === 401 ? 'signin' : 'missing')
      }
    }).catch(() => say('offline'))
  }, [])
  useEffect(() => { load() }, [load])
  const online = useProjectSignals(data ? id : '', load)

  async function run(work: (headers: Record<string, string>) => Promise<{ data?: unknown; error?: unknown }>, form?: HTMLFormElement) {
    setBusy(true); say('')
    try {
      const r = await work(await eligibilityHeaders())
      if (r.data) { setData(r.data as Workspace); form?.reset(); pending.current = { text: '', id: '' } }
      else { say(problem(r.error)); load() }
    } catch { say('offline') } finally { setBusy(false) }
  }
  const fields = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
  }
  const role = data?.role ?? ''
  const staff = ['lead', 'manager', 'developer'].includes(role)
  const runs = role === 'lead' || role === 'manager'
  const who = (value: string) => ({ client: t('Client', 'গ্রাহক'), collaborator: t('Client colleague', 'গ্রাহকের সহকর্মী'), manager: t('Project manager', 'প্রজেক্ট ম্যানেজার'), developer: t('Developer', 'ডেভেলপার'), lead: t('LogicMaple', 'LogicMaple') } as Record<string, string>)[value] ?? value
  const state = (value: string) => ({ planned: t('Planned', 'পরিকল্পিত'), active: t('In progress', 'চলছে'), 'in-review': t('Waiting for review', 'পর্যালোচনার অপেক্ষায়'), 'changes-requested': t('Changes requested', 'পরিবর্তন চাওয়া হয়েছে'), done: t('Approved', 'অনুমোদিত') } as Record<string, string>)[value] ?? value
  const today = new Date().toISOString().slice(0, 10)

  function send(event: FormEvent<HTMLFormElement>) {
    const f = fields(event)
    const form = event.currentTarget
    const text = String(f.get('text'))
    if (pending.current.text !== text) pending.current = { text, id: crypto.randomUUID() }
    void run(headers => api.POST('/v1/studio/projects/{id}/messages', { headers, params: { path: { id } }, body: { id: pending.current.id, milestone: String(f.get('milestone') ?? '') || null, text, internal: f.has('internal') } }), form)
  }
  function step(event: FormEvent<HTMLFormElement>, m: Schema['MilestoneView']) {
    const f = fields(event)
    void run(headers => api.POST('/v1/studio/projects/{id}/milestones/{milestone}', { headers, params: { path: { id, milestone: m.id } }, body: {
      revision: Number(m.revision), action: String(f.get('action')), note: String(f.get('note') ?? '') || null, confirm: f.has('confirm'),
      target: String(f.get('target') ?? '') || null, dependsOn: f.has('depends') ? String(f.get('depends')).split(',').map(Number).filter(Boolean) : null } }), event.currentTarget)
  }
  function upload(event: FormEvent<HTMLFormElement>, m: Schema['MilestoneView']) {
    const body = fields(event)
    void run(async headers => {
      const r = await fetch('/api/v1/studio/projects/' + id + '/milestones/' + m.id + '/files', { method: 'POST', headers, body })
      const value = await r.json().catch(() => undefined)
      return r.ok ? { data: value } : { error: value }
    }, event.currentTarget)
  }

  return <section className="automation">
    <title>{(data?.title ?? t('Project', 'প্রজেক্ট')) + ' | LogicMaple'}</title>
    <nav className="row"><a href="/me/projects">{t('My projects', 'আমার প্রজেক্ট')}</a>{role !== 'collaborator' ? <a href={'/me/projects/account?id=' + id}>{t('Billing and handover', 'বিল ও হস্তান্তর')}</a> : <a href={'/me/projects/account?id=' + id}>{t('Handover', 'হস্তান্তর')}</a>}{staff && <a href="/admin/studio/projects">{t('Work calendar', 'কাজের ক্যালেন্ডার')}</a>}</nav>
    <p role="status">{message === 'signin' ? <a href="/auth/sign-in">{t('Sign in to open the project', 'সাইন ইন করুন')}</a>
      : message === 'missing' ? t('This project is not available to you.', 'এই প্রজেক্ট আপনার জন্য নেই।') : message === 'offline' ? t('Could not load. Retry.', 'লোড হয়নি।') : message}</p>
    {!data ? !message && <p>{t('Loading…', 'লোড হচ্ছে…')}</p> : <>
      <h1>{data.title}</h1>
      <p>{data.reference} · {who(data.role)} · {t('Revision rounds used', 'ব্যবহৃত সংশোধন')} {data.revisionsUsed}/{data.revisionsIncluded} · {online ? t('Live updates on', 'লাইভ আপডেট চালু') : t('Live updates off. Reload to refresh.', 'লাইভ আপডেট বন্ধ।')}</p>
      {data.closed && <p role="note">{t('This project is closed. Its history stays readable.', 'প্রজেক্টটি বন্ধ। ইতিহাস পড়া যাবে।')}</p>}
      <h2>{t('Milestones', 'মাইলস্টোন')}</h2>
      {data.milestones.map(m => {
        const files = data.files.filter(x => x.milestone === m.id)
        const late = m.state !== 'done' && m.target < today
        return <article className="tool-card" key={m.id}>
          <h3>{m.position}. {m.title}</h3>
          <p>{state(m.state)}{late && <strong> · {t('Late', 'বিলম্বিত')}</strong>} · {t('Target', 'লক্ষ্য')} {m.target} · {money(data.currency, m.amount)} {t('before tax', 'কর ছাড়া')} · {t('payment due', 'পরিশোধ')} {m.paymentDue}
            {!!m.dependsOn.length && <> · {t('after milestone', 'যার পরে')} {m.dependsOn.join(', ')}{m.blocked && ' (' + t('waiting', 'অপেক্ষায়') + ')'}</>}</p>
          {m.reviewNote && <p role="note">{t('For review', 'পর্যালোচনার জন্য')}: {m.reviewNote}</p>}
          {!!files.length && <ul>{files.map(f => <li key={f.id}>{f.state === 'clean' ? <a href={'/api/v1/studio/projects/' + data.id + '/files/' + f.id} download>{f.name}</a> : f.name}
            {' '}v{f.version} · {(Number(f.size) / 1024).toFixed(0)} KB{f.state !== 'clean' && ' · ' + t('held until scanned', 'যাচাই বাকি')}{m.reviewFiles.includes(f.id) && <strong> · {t('in this review', 'এই পর্যালোচনায়')}</strong>}{f.note && ' · ' + f.note}</li>)}</ul>}
          {role === 'client' && m.state === 'in-review' && <form className="tool-filter" onSubmit={e => step(e, m)}>
            <label>{t('What should change?', 'কী বদলাতে হবে?')}<textarea name="note" maxLength={1000} rows={3} /></label>
            <label className="row"><input type="checkbox" name="confirm" required /> <span>{t('I checked the files in this review and confirm my choice.', 'ফাইল দেখে নিশ্চিত করছি।')}</span></label>
            <button name="action" value="approve" disabled={busy}>{t('Approve milestone', 'অনুমোদন')}</button>
            <button name="action" value="changes" disabled={busy}>{t('Request changes', 'পরিবর্তন চান')}</button>
          </form>}
          {staff && !data.closed && <>
            {m.state === 'planned' && <form onSubmit={e => step(e, m)}><button name="action" value="start" disabled={busy || m.blocked}>{t('Start work', 'কাজ শুরু')}</button></form>}
            {(m.state === 'active' || m.state === 'changes-requested') && <form className="tool-filter" onSubmit={e => step(e, m)}>
              <label>{t('What should the client review?', 'গ্রাহক কী দেখবেন?')}<input name="note" required maxLength={1000} /></label>
              <button name="action" value="review" disabled={busy}>{t('Request review', 'পর্যালোচনা চান')}</button></form>}
            <details><summary>{t('Add a file version', 'ফাইল সংস্করণ যোগ')}</summary><form className="tool-filter" onSubmit={e => upload(e, m)}>
              <label>{t('File (PDF, PNG, JPEG or ZIP, up to 10 MB)', 'ফাইল (সর্বোচ্চ ১০ MB)')}<input name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.zip" /></label>
              <label>{t('Version note', 'নোট')}<input name="note" maxLength={300} /></label><button disabled={busy}>{t('Upload', 'আপলোড')}</button></form></details>
            {runs && m.state !== 'done' && <details><summary>{t('Plan', 'পরিকল্পনা')}</summary><form className="tool-filter" key={m.revision} onSubmit={e => step(e, m)}>
              <label>{t('Target date', 'লক্ষ্য তারিখ')}<input name="target" type="date" required defaultValue={m.target} /></label>
              <label>{t('Depends on milestone numbers', 'যে মাইলস্টোনের পরে')}<input name="depends" pattern="[0-9, ]*" defaultValue={m.dependsOn.join(', ')} /></label>
              <button name="action" value="plan" disabled={busy}>{t('Save plan', 'সংরক্ষণ')}</button></form></details>}
          </>}
        </article>
      })}

      <h2>{t('Price and scope changes', 'মূল্য ও পরিধি পরিবর্তন')}</h2>
      {!data.changes.length && <p>{t('No changes to the accepted quote.', 'গৃহীত কোটেশনে কোনো পরিবর্তন নেই।')}</p>}
      {data.changes.map(c => <article className="tool-card" key={c.id}>
        <h3>{c.title}</h3><p>{c.description}</p>
        <p>{money(data.currency, c.amount)} + {t('tax', 'কর')} {money(data.currency, c.tax)} · {t('extra revision rounds', 'অতিরিক্ত সংশোধন')} {c.extraRevisions} · {t('due', 'তারিখ')} {c.due} · <strong>{c.state === 'proposed' ? t('Awaiting client decision', 'গ্রাহকের সিদ্ধান্ত বাকি') : c.state === 'accepted' ? t('Accepted', 'গৃহীত') : t('Declined', 'প্রত্যাখ্যাত')}</strong></p>
        {role === 'client' && c.state === 'proposed' && <form className="tool-filter" onSubmit={e => { const f = fields(e); void run(headers => api.POST('/v1/studio/projects/{id}/changes/{change}', { headers, params: { path: { id, change: c.id } }, body: { hash: c.hash, accept: f.get('action') === 'accept', confirm: f.has('confirm') } })) }}>
          <label className="row"><input type="checkbox" name="confirm" required /> <span>{t('I confirm my decision on this price and scope.', 'এই মূল্য ও পরিধিতে আমার সিদ্ধান্ত নিশ্চিত করছি।')}</span></label>
          <button name="action" value="accept" disabled={busy}>{t('Accept change', 'গ্রহণ')}</button><button name="action" value="decline" disabled={busy}>{t('Decline change', 'প্রত্যাখ্যান')}</button></form>}
      </article>)}
      {runs && !data.closed && <details><summary>{t('Propose a change', 'পরিবর্তন প্রস্তাব')}</summary><form className="tool-filter" onSubmit={e => { const f = fields(e); const form = e.currentTarget
        void run(headers => api.POST('/v1/studio/projects/{id}/changes', { headers, params: { path: { id } }, body: { id: crypto.randomUUID(), title: String(f.get('title')), description: String(f.get('description')), amount: Number(f.get('amount')), extraRevisions: Number(f.get('extra')), due: String(f.get('due')) } }), form) }}>
        <label>{t('Change title', 'শিরোনাম')}<input name="title" required maxLength={120} /></label>
        <label>{t('What changes', 'কী বদলাবে')}<textarea name="description" required maxLength={2000} rows={3} /></label>
        <label>{t('Added price before tax', 'অতিরিক্ত মূল্য')} ({data.currency})<input name="amount" type="number" min="0" step="0.01" required defaultValue="0" /></label>
        <label>{t('Added revision rounds', 'অতিরিক্ত সংশোধন')}<input name="extra" type="number" min="0" max="20" required defaultValue="0" /></label>
        <label>{t('Due date', 'তারিখ')}<input name="due" type="date" required min={today} /></label>
        <button disabled={busy}>{t('Send to client', 'গ্রাহককে পাঠান')}</button></form></details>}

      <h2>{t('Discussion', 'আলোচনা')}</h2>
      {!data.messages.length && <p>{t('No messages yet.', 'এখনও কোনো বার্তা নেই।')}</p>}
      <ul>{data.messages.map(m => <li key={m.id}><strong>{m.mine ? t('You', 'আপনি') : who(m.author)}</strong>
        {m.milestone && ' · ' + data.milestones.find(x => x.id === m.milestone)?.title}{m.internal && <em> · {t('internal', 'অভ্যন্তরীণ')}</em>} · {new Date(m.at).toLocaleString()}<br />{m.text}</li>)}</ul>
      {!data.closed && <form className="tool-filter" style={{ gridTemplateColumns: 'minmax(0, 40rem)' }} onSubmit={send}>
        <label>{t('About', 'বিষয়')}<select name="milestone"><option value="">{t('The whole project', 'পুরো প্রজেক্ট')}</option>{data.milestones.map(m => <option key={m.id} value={m.id}>{m.position}. {m.title}</option>)}</select></label>
        <label>{t('Message', 'বার্তা')}<textarea name="text" required maxLength={2000} rows={3} /></label>
        {staff && <label className="row"><input type="checkbox" name="internal" /> <span>{t('Internal note, hidden from the client', 'অভ্যন্তরীণ নোট')}</span></label>}
        <p><small>{t('Never post passwords or keys. Ask for a secure handover instead.', 'পাসওয়ার্ড বা কী লিখবেন না।')}</small></p>
        <button disabled={busy}>{t('Send message', 'বার্তা পাঠান')}</button>
      </form>}

      {runs && <><h2>{t('People', 'সদস্য')}</h2>
        <ul>{data.members.map(x => <li key={x.role + x.id}>{who(x.role)}{x.label && ' · ' + x.label}</li>)}</ul>
        <form className="tool-filter" onSubmit={e => { const f = fields(e); const form = e.currentTarget
          void run(headers => api.POST('/v1/studio/projects/{id}/members', { headers, params: { path: { id } }, body: { email: String(f.get('email')), role: String(f.get('role')), remove: f.get('action') === 'remove' } }), form) }}>
          <label>{t('Account email', 'অ্যাকাউন্টের ইমেইল')}<input name="email" type="email" required autoComplete="off" /></label>
          <label>{t('Role', 'ভূমিকা')}<select name="role"><option value="developer">{who('developer')}</option><option value="collaborator">{who('collaborator')}</option>{role === 'lead' && <option value="manager">{who('manager')}</option>}</select></label>
          <button name="action" value="add" disabled={busy}>{t('Add person', 'যোগ করুন')}</button><button name="action" value="remove" disabled={busy}>{t('Remove person', 'সরান')}</button>
        </form></>}

      <h2>{t('Timeline', 'সময়রেখা')}</h2>
      <ol>{[...data.timeline].reverse().map(x => <li key={x.seq}>{new Date(x.at).toLocaleString()} · {x.text}{x.internal && <em> · {t('internal', 'অভ্যন্তরীণ')}</em>}</li>)}</ol>
    </>}
  </section>
}
