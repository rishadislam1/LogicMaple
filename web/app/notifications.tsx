'use client'

import { useState } from 'react'
import { Bell, RefreshCw } from 'lucide-react'
import { useSettings } from './store'
import { Panel } from './ui'
import { linkText, useMarkReadMutation, useNoticesQuery, useRealtime, type Notice } from './realtime'

function describe(notice: Notice, bn: boolean) {
  if (notice.kind === 'study-reminder') return {
    text: bn ? 'পড়ার সময় হয়েছে।' : 'Your study session is due.',
    href: '/me/learning/'+encodeURIComponent(notice.detail), action: bn ? 'পড়ুন' : 'Continue learning',
  }
  if (notice.kind === 'order-receipt') return {
    text: bn ? 'অর্ডারের রসিদ হালনাগাদ হয়েছে।' : 'Your order receipt has been updated.',
    href: '/me/orders/'+encodeURIComponent(notice.detail)+'/invoice', action: bn ? 'রসিদ দেখুন' : 'View receipt',
  }
  const role = notice.detail
  if (notice.kind === 'role-invited') return {
    text: bn ? `কর্মীর আমন্ত্রণ: ${role}` : `Staff invitation: ${role}`,
    href: '/me/settings', action: bn ? 'আমন্ত্রণ দেখুন' : 'Review invitation',
  }
  if (notice.kind === 'role-changed') return {
    text: bn ? `আপনার কর্মী-অনুমতি বদলেছে (${role})। আবার সাইন ইন করুন।` : `Your staff access changed (${role}). Sign in again to continue.`,
    href: '/auth/sign-in', action: bn ? 'সাইন ইন' : 'Sign in',
  }
  return {
    text: bn ? 'একজন প্রশাসক আপনার একটি সেশন শেষ করেছেন।' : 'An administrator ended one of your sessions.',
    href: '/me/settings', action: bn ? 'সেশন দেখুন' : 'Review sessions',
  }
}

export function NotificationBell() {
  const bn = useSettings().language === 'bn'
  const t = (en: string, bangla: string) => bn ? bangla : en
  const { session, links } = useRealtime()
  const [open, setOpen] = useState(false)
  const member = session === 'member'
  const { data, error, isLoading, isFetching, refetch } = useNoticesQuery(undefined, { skip: !member })
  const [mark, marking] = useMarkReadMutation()
  if (!member) return null
  const unread = data?.unread ?? 0
  const label = t('Notifications', 'বিজ্ঞপ্তি') + (unread ? ` · ${unread.toLocaleString(bn ? 'bn' : 'en')} ${t('unread', 'অপঠিত')}` : '')
  const when = (value: string) => new Date(value).toLocaleString(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
  return <>
    <button className="icon bell" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Bell size={20} aria-hidden />{unread > 0 && <span className="count" aria-hidden>{unread > 9 ? '9+' : unread}</span>}
    </button>
    {open && <Panel title={t('Notifications', 'বিজ্ঞপ্তি')} close={() => setOpen(false)} drawer>
      <div className="notices">
        <p className="link" data-state={links.notifications} role="status">{linkText(links.notifications, bn)}</p>
        {error === 'session' ? <p role="alert">{t('Your session has ended.', 'আপনার সেশন শেষ হয়েছে।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p>
          : error ? <p role="alert">{error === 'busy' ? t('Too many requests. Wait a moment.', 'অনেক অনুরোধ। একটু অপেক্ষা করুন।') : t('Notifications could not be loaded.', 'বিজ্ঞপ্তি লোড করা যায়নি।')}
            <button className="text" onClick={() => refetch()}><RefreshCw size={16} aria-hidden />{t('Try again', 'আবার চেষ্টা করুন')}</button></p>
          : isLoading || !data ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p>
          : data.items.length === 0 ? <p>{t('No notifications yet. Account and staff updates appear here.', 'এখনও কোনো বিজ্ঞপ্তি নেই। অ্যাকাউন্ট ও কর্মী-সংক্রান্ত আপডেট এখানে দেখাবে।')}</p>
          : <>
            {unread > 0 && <button className="text" disabled={marking.isLoading} onClick={() => mark('all')}>{t('Mark all as read', 'সব পঠিত করুন')}</button>}
            {marking.isError && <p role="alert">{t('Could not update. Try again.', 'হালনাগাদ করা যায়নি। আবার চেষ্টা করুন।')}</p>}
            <ul aria-busy={isFetching}>{data.items.map(notice => {
              const item = describe(notice, bn)
              return <li key={notice.id} data-read={notice.read}>
                <strong>{!notice.read && <span className="sr">{t('Unread: ', 'অপঠিত: ')}</span>}{item.text}</strong>
                <time dateTime={notice.created}>{when(notice.created)}</time>
                <span><a href={item.href}>{item.action}</a>
                  {!notice.read && <button className="text" disabled={marking.isLoading} onClick={() => mark(notice.id)}>{t('Mark read', 'পঠিত করুন')}</button>}</span>
              </li>
            })}</ul>
          </>}
      </div>
    </Panel>}
  </>
}
