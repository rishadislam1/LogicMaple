'use client'

import { useState } from 'react'
import { Bell, RefreshCw } from 'lucide-react'
import { useSettings } from './store'
import { Panel } from './ui'
import { linkText, useMarkReadMutation, useNoticesQuery, useRealtime } from './realtime'
import { describe } from './updates/copy'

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
  // The accessible name repeats the visible count exactly.
  const count = Math.min(unread, 99).toLocaleString(bn ? 'bn' : 'en') + (unread > 99 ? '+' : '')
  const label = t('Notifications', 'বিজ্ঞপ্তি') + (unread ? ` · ${count} ${t('unread', 'অপঠিত')}` : '')
  const when = (value: string) => new Date(value).toLocaleString(bn ? 'bn' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
  return <>
    <button className="icon bell" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Bell size={20} aria-hidden />{unread > 0 && <span className="count" aria-hidden>{count}</span>}
    </button>
    {open && <Panel title={t('Notifications', 'বিজ্ঞপ্তি')} close={() => setOpen(false)} drawer>
      <div className="notices">
        <p className="link" data-state={links.notifications} role="status">{linkText(links.notifications, bn)}</p>
        {error === 'session' ? <p role="alert">{t('Your session has ended.', 'আপনার সেশন শেষ হয়েছে।')} <a href="/auth/sign-in">{t('Sign in', 'সাইন ইন')}</a></p>
          : error ? <p role="alert">{error === 'busy' ? t('Too many requests. Wait a moment.', 'অনেক অনুরোধ। একটু অপেক্ষা করুন।') : t('Notifications could not be loaded.', 'বিজ্ঞপ্তি লোড করা যায়নি।')}
            <button className="text" onClick={() => refetch()}><RefreshCw size={16} aria-hidden />{t('Try again', 'আবার চেষ্টা করুন')}</button></p>
          : isLoading || !data ? <p>{t('Loading…', 'লোড হচ্ছে…')}</p>
          : data.items.length === 0 ? <p>{t('No notifications yet. Changes to saved items and your account appear here.', 'এখনও কোনো বিজ্ঞপ্তি নেই। সংরক্ষিত বিষয় ও অ্যাকাউন্টের আপডেট এখানে দেখাবে।')}</p>
          : <>
            {unread > 0 && <button className="text" disabled={marking.isLoading} onClick={() => mark('all')}>{t('Mark all as read', 'সব পঠিত করুন')}</button>}
            {marking.isError && <p role="alert">{t('Could not update. Try again.', 'হালনাগাদ করা যায়নি। আবার চেষ্টা করুন।')}</p>}
            <ul aria-busy={isFetching}>{data.items.map(notice => {
              const item = describe(notice, bn)
              return <li key={notice.id} data-read={notice.read}>
                <strong>{!notice.read && <span className="sr">{t('Unread: ', 'অপঠিত: ')}</span>}{item.text}</strong>
                {item.title && <span>{item.title}</span>}
                {item.changes && <span>{item.changes}</span>}
                <time dateTime={notice.created}>{when(notice.created)}</time>
                <span><a href={item.href}>{item.action}</a>
                  {!notice.read && <button className="text" disabled={marking.isLoading} onClick={() => mark(notice.id)}>{t('Mark read', 'পঠিত করুন')}</button>}</span>
              </li>
            })}</ul>
          </>}
        <p><a href="/me/inbox">{t('Open inbox', 'ইনবক্স খুলুন')}</a> · <a href="/me/settings/notifications">{t('Notification settings', 'বিজ্ঞপ্তি সেটিংস')}</a></p>
      </div>
    </Panel>}
  </>
}
