'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useDispatch } from 'react-redux'
import {forgetReading} from './me/reading/session'
import { realtime } from './realtime'
import { change } from './admin/actions'
import { ShieldCheck } from 'lucide-react'
import { useSettings } from './store'
import { createDirectoryClient } from './api/client'
import type { components } from './api/schema'

type Profile = components['schemas']['Profile']
type Reply = components['schemas']['AccountReply']
const api = createDirectoryClient()
const titles: Record<string,string[]> = {
  register: ['Create account','অ্যাকাউন্ট খুলুন'], 'sign-in': ['Sign in','সাইন ইন'],
  verify: ['Verify email','ইমেইল যাচাই'], recover: ['Recover password','পাসওয়ার্ড পুনরুদ্ধার'],
  reset: ['Reset password','পাসওয়ার্ড বদলান'], mfa: ['Two-step sign-in','দুই ধাপে সাইন ইন'],
  recovery: ['Use a recovery code','রিকভারি কোড ব্যবহার করুন'], expired: ['Code expired','কোডের মেয়াদ শেষ'],
  resend: ['Resend verification','আবার কোড পাঠান'], settings: ['Account settings','অ্যাকাউন্ট সেটিংস']
}

export default function Account({ action }: { action: string }) {
  const bn = useSettings().language === 'bn'
  const t = (en:string, bangla:string) => bn ? bangla : en
  const [invites, setInvites] = useState<components['schemas']['AdminRow'][]>([])
  const [me, setMe] = useState<Profile>()
  const [notice, say] = useState('')
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false)
  const [busy, wait] = useState(false)
  const [setup, setSetup] = useState<Reply>()
  const dispatch = useDispatch()
  const settings = action === 'settings'
  const title = (key:string) => titles[key][bn ? 1 : 0]
  const link = (key:string) => <a href={'/auth/'+key}>{title(key)}</a>
  useEffect(() => {
    if (!settings) return
    api.GET('/v1/auth/admin/inbox').then(({ data }) => {
      if (data) setInvites(data)
    }).catch(() => say(bn ? 'সংযোগ নেই' : 'Connection failed'))
    api.GET('/v1/auth/me').then(({ data, response }) => {
      if (response.status === 401) location.replace('/auth/sign-in')
      else if (data) setMe(data)
      else say(bn ? 'লোড করা যায়নি' : 'Account unavailable')
    }).catch(() => say(bn ? 'সংযোগ নেই' : 'Connection failed'))
  }, [settings,bn])

  async function submit(mode:string, form = new FormData(), id = '') {
    if (busy) return
    wait(true)
    say('')
    try {
      const csrf = await api.GET('/v1/auth/csrf')
      if (!csrf.data) throw Error()
      const headers = { 'X-CSRF': csrf.data.token }
      const value = (name:string) => String(form.get(name) ?? '').trim()
      const email = value('email')
      const password = String(form.get('password') ?? '')
      const code = value('code') || null
      const token = value('token')
      if (mode === 'save' || mode === 'revoke') {
        const result = mode === 'save'
          ? await api.PUT('/v1/auth/{id}', { headers, params:{ path:{ id } }, body:{
            displayName:value('displayName'), analytics:form.has('analytics'), ai:form.has('ai')
          } })
          : await api.DELETE('/v1/auth/sessions/{id}', { headers, params:{ path:{ id } } })
        if (!result.response.ok) throw Error()
        if (mode === 'revoke') location.reload()
        else say(t('Changes saved','সংরক্ষিত হয়েছে'))
        return
      }
      const { data } = mode === 'logout' ? await api.POST('/v1/auth/logout',{ headers })
        : mode === 'setup' ? await api.POST('/v1/auth/mfa',{ headers, body:{ password, code } })
        : mode === 'register' ? await api.POST('/v1/auth/register',{ headers, body:{ email,password } })
        : mode === 'recover' ? await api.POST('/v1/auth/recover',{ headers, body:{ email } })
        : mode === 'resend' ? await api.POST('/v1/auth/resend',{ headers, body:{ email } })
        : mode === 'verify' ? await api.POST('/v1/auth/verify',{ headers, body:{ email,token } })
        : mode === 'reset' ? await api.POST('/v1/auth/reset',{ headers, body:{ email,token,password } })
        : await api.POST('/v1/auth/login',{ headers, body:{ email,password,code,recovery:mode === 'recovery' } })
      if (!data) throw Error()
      // Dispose live sockets before leaving; the server also closes them when the session is deleted.
      if (mode === 'logout') {
        forgetReading()
        dispatch(realtime.actions.stop())
      }
      const checkout = new URLSearchParams(location.search).get('next') === '/checkout'
      if (data.status === 'invalid') {
        say(t('Check your details and try again. Expired codes must be replaced.','তথ্য যাচাই করুন। মেয়াদ শেষ হলে নতুন কোড নিন।'))
      } else if (mode === 'setup') setSetup(data)
      else if (data.status === 'mfa') location.assign(checkout ? '/auth/mfa?next=/checkout' : '/auth/mfa')
      else if (mode === 'recover') location.assign('/auth/reset')
      else if (data.status === 'sent') location.assign('/auth/verify')
      else if (checkout && ['sign-in','mfa','recovery'].includes(mode)) location.assign('/checkout')
      else location.assign(['logout','verify','reset'].includes(mode) ? '/auth/sign-in' : '/me/settings')
    } catch {
      say(t('Request failed. Refresh or try again later.','অনুরোধ ব্যর্থ হয়েছে। পরে চেষ্টা করুন।'))
    } finally { wait(false) }
  }
  const fresh = ['register','reset'].includes(action)
  const password = <label>{t('Password','পাসওয়ার্ড')}
    <input type="password" name="password" required minLength={12} maxLength={256} autoComplete={fresh?'new-password':'current-password'}/>
    {fresh && <small>{t('12+ characters with uppercase, lowercase, number and symbol.','অন্তত ১২ অক্ষর, বড় ও ছোট হাতের অক্ষর, সংখ্যা ও চিহ্ন।')}</small>}</label>
  const otp = <label>{action === 'recovery' ? t('Recovery code','রিকভারি কোড') : t('Authenticator code','অ্যাপের কোড')}
    <input name="code" required autoComplete="one-time-code"/></label>
  return <section className="account">
    <title>{title(action) + ' | LogicMaple'}</title>
    <ShieldCheck size={36} aria-hidden />
    <h1>{title(action)}</h1>
    {!settings && action !== 'expired' && <form method="post" onSubmit={e=>{e.preventDefault(); void submit(action,new FormData(e.currentTarget))}}>
      {['verify','reset'].includes(action) && <p>{t('If eligible, you’ll receive a code by email. It expires in 30 minutes.','প্রযোজ্য হলে ইমেইলে কোড পাবেন। মেয়াদ ৩০ মিনিট।')}</p>}
      {action === 'recovery' && <p>{t('This signs out all devices and removes the old authenticator. Set up a new one in settings.','সব ডিভাইস সাইন আউট হবে। সেটিংসে নতুন অ্যাপ যুক্ত করুন।')}</p>}
      <label>{t('Email','ইমেইল')}<input required type="email" name="email" autoComplete="username"/></label>
      {['verify','reset'].includes(action) && <label>{t('Email code','ইমেইলের কোড')}<input required name="token" autoComplete="one-time-code"/></label>}
      {!['verify','recover','resend'].includes(action) && password}
      {['mfa','recovery'].includes(action) && otp}
      <button disabled={!hydrated || busy}>{title(action)}</button>
    </form>}
    {settings && !me && !notice && <p>{t('Loading…','লোড হচ্ছে…')}</p>}
    {me && (setup?.recoveryCodes ? <>
      <h2>{t('Save these single-use codes offline, then sign in again.','কোডগুলো নিরাপদে রেখে আবার সাইন ইন করুন।')}</h2>
      <pre>{setup.recoveryCodes.join('\n')}</pre>{link('sign-in')}
    </> : <>
      <p>{me.email}</p>
      <p><a href="/me/inbox">{t('Inbox','ইনবক্স')}</a> · <a href="/me/settings/notifications">{t('Notification settings','বিজ্ঞপ্তি সেটিংস')}</a></p>
      <p><a href="/me/files">{t('My files','আমার ফাইল')}</a></p>
      <p><a href="/me/applications">{t('Application planner','আবেদন পরিকল্পনা')}</a></p>
      {me.roles.some(role => !['student','buyer','client'].includes(role)) &&
        <a href="/admin">{t('Admin workspace','প্রশাসন')}</a>}
      {invites.map(invite => <p key={invite.id}>{t('Staff invitation','কর্মীর আমন্ত্রণ')} · {invite.label}
        {me.mfa ? <button disabled={busy} onClick={async ()=>{
          if (!confirm(t('Accept and sign in again?','গ্রহণ করে আবার সাইন ইন করবেন?'))) return
          wait(true)
          try {
            if (await change('accept', invite.id) === 204) location.assign('/auth/sign-in')
            else say(t('Invitation unavailable','আমন্ত্রণ পাওয়া যায়নি'))
          } catch { say(t('Connection failed','সংযোগ ব্যর্থ')) }
          finally { wait(false) }
        }}>{t('Accept','গ্রহণ')}</button> : t('Set up MFA first','আগে এমএফএ চালু করুন')}
      </p>)}
      <form onSubmit={e=>{e.preventDefault(); void submit('save',new FormData(e.currentTarget),me.id)}}>
        <label>{t('Display name','নাম')}<input name="displayName" defaultValue={me.displayName} maxLength={80}/></label>
        <label><input type="checkbox" name="analytics" defaultChecked={me.analytics}/> {t('Allow usage analytics','ব্যবহার বিশ্লেষণের অনুমতি')}</label>
        <label><input type="checkbox" name="ai" defaultChecked={me.ai}/> {t('Allow AI personalization','এআই ব্যক্তিগতকরণের অনুমতি')}</label>
        <button disabled={busy}>{t('Save settings','সংরক্ষণ')}</button>
      </form>
      <h2>{title('mfa')}</h2>
      {me.mfa ? t('Enabled','সক্রিয়') : <form onSubmit={e=>{e.preventDefault(); void submit('setup',new FormData(e.currentTarget))}}>
        {password}
        {setup?.key && <><p>{t('Enter this key in your authenticator app','অ্যাপে এই কী দিন')}</p><code>{setup.key}</code>{otp}</>}
        <button disabled={busy}>{setup?.key ? t('Confirm','নিশ্চিত করুন') : t('Set up authenticator','অ্যাপ যুক্ত করুন')}</button>
      </form>}
      <h2>{t('Active sessions','সক্রিয় সেশন')}</h2>
      {me.sessions.map(s=><p key={s.id}>{new Date(s.started).toLocaleString(bn?'bn':'en')} · {s.current ? t('This device','এই ডিভাইস') :
        <button disabled={busy} onClick={()=>submit('revoke',undefined,s.id)}>{t('Revoke','বাতিল')}</button>}</p>)}
      <button disabled={busy} onClick={()=>submit('logout')}>{t('Sign out','সাইন আউট')}</button>
    </>)}
    <div role="status">{busy ? t('Working…','অপেক্ষা করুন…') : notice}</div>
    {!settings && <nav>{action !== 'sign-in' ? link('sign-in') : link('register')}
      {['verify','expired','sign-in'].includes(action) && link('resend')}
      {['sign-in','expired','reset'].includes(action) && link('recover')}
      {action === 'mfa' && link('recovery')}</nav>}
  </section>
}
