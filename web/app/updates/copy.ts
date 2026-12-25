import type { Notice } from '../realtime'

type Pair = readonly [string, string]
export const topics: Record<string, Pair> = {
  account: ['Account and security', 'অ্যাকাউন্ট ও নিরাপত্তা'],
  payments: ['Orders and payments', 'অর্ডার ও পেমেন্ট'],
  processing: ['Upload processing', 'আপলোড প্রক্রিয়াকরণ'],
  programmes: ['Saved programme changes', 'সংরক্ষিত প্রোগ্রামের পরিবর্তন'],
  deadlines: ['Tracked deadlines and alarms', 'অনুসরণ করা সময়সীমা ও সতর্কতা'],
  learning: ['Study reminders and new chapters', 'পড়ার স্মরণিকা ও নতুন অধ্যায়'],
  videos: ['Followed channels', 'অনুসরণ করা চ্যানেল'],
  news: ['LogicMaple news', 'LogicMaple-এর খবর'],
  tools: ['New versions of tools you own', 'আপনার কেনা টুলের নতুন সংস্করণ'],
  projects: ['Studio project updates', 'স্টুডিও প্রজেক্ট আপডেট'],
}
// The server keeps these in the inbox.
export const required = ['account', 'payments']

const changes: Record<string, Pair> = {
  title: ['title', 'শিরোনাম'], fees: ['fees', 'ফি'], requirements: ['entry requirements', 'ভর্তির শর্ত'],
  deadlines: ['intakes and deadlines', 'ভর্তির সময় ও সময়সীমা'], details: ['programme details', 'প্রোগ্রামের বিবরণ'],
  archived: ['no longer listed', 'তালিকা থেকে সরানো হয়েছে'], available: ['listed again', 'আবার তালিকাভুক্ত'],
  date: ['closing date', 'শেষ তারিখ'], status: ['status', 'অবস্থা'], wording: ['official wording', 'অফিসিয়াল বিবরণ'],
  cancelled: ['cancelled', 'বাতিল'], estimated: ['estimated date', 'আনুমানিক তারিখ'],
  'due-7': ['closes within 7 days', '৭ দিনের মধ্যে শেষ'], 'due-1': ['closes within 1 day', '১ দিনের মধ্যে শেষ'],
  ready: ['ready', 'প্রস্তুত'], failed: ['failed', 'ব্যর্থ'], rejected: ['rejected by the safety check', 'নিরাপত্তা যাচাইয়ে প্রত্যাখ্যাত'],
}

export function describe(notice: Notice, bn: boolean) {
  const at = bn ? 1 : 0
  const id = encodeURIComponent(notice.detail)
  const role = notice.detail
  const all: Record<string, { text: Pair; href: string; action: Pair }> = {
    'study-reminder': { text: ['Your study session is due.', 'পড়ার সময় হয়েছে।'], href: '/me/learning/' + id, action: ['Continue learning', 'পড়ুন'] },
    'order-receipt': { text: ['Your order receipt has been updated.', 'অর্ডারের রসিদ হালনাগাদ হয়েছে।'], href: '/me/orders/' + id + '/invoice', action: ['View receipt', 'রসিদ দেখুন'] },
    'role-invited': { text: [`Staff invitation: ${role}`, `কর্মীর আমন্ত্রণ: ${role}`], href: '/me/settings', action: ['Review invitation', 'আমন্ত্রণ দেখুন'] },
    'role-changed': { text: [`Your staff access changed (${role}). Sign in again to continue.`, `আপনার কর্মী-অনুমতি বদলেছে (${role})। আবার সাইন ইন করুন।`], href: '/auth/sign-in', action: ['Sign in', 'সাইন ইন'] },
    'session-ended': { text: ['An administrator ended one of your sessions.', 'একজন প্রশাসক আপনার একটি সেশন শেষ করেছেন।'], href: '/me/settings', action: ['Review sessions', 'সেশন দেখুন'] },
    'programme-changed': { text: ['A saved programme changed.', 'সংরক্ষিত একটি প্রোগ্রাম বদলেছে।'], href: '/programmes/' + id, action: ['View programme', 'প্রোগ্রাম দেখুন'] },
    'deadline-changed': { text: ['A tracked deadline changed.', 'অনুসরণ করা একটি সময়সীমা বদলেছে।'], href: '/deadlines', action: ['Check deadlines', 'সময়সীমা দেখুন'] },
    'deadline-alarm': { text: ['A tracked deadline is close.', 'অনুসরণ করা একটি সময়সীমা কাছে এসেছে।'], href: '/deadlines', action: ['Check deadlines', 'সময়সীমা দেখুন'] },
    'chapter-added': { text: ['A tutorial you read has a new chapter.', 'আপনার পড়া টিউটোরিয়ালে নতুন অধ্যায় এসেছে।'], href: '/tutorials/' + id, action: ['Read tutorial', 'টিউটোরিয়াল পড়ুন'] },
    'video-added': { text: ['A channel you follow has a new video.', 'অনুসরণ করা চ্যানেলে নতুন ভিডিও এসেছে।'], href: '/videos/watch/' + id, action: ['Watch video', 'ভিডিও দেখুন'] },
    'processing-finished': { text: ['Video processing finished.', 'ভিডিও প্রক্রিয়াকরণ শেষ হয়েছে।'], href: '/admin/media/video', action: ['Open videos', 'ভিডিও খুলুন'] },
    'tool-update': { text: ['A tool you own has a new version.', 'আপনার কেনা টুলের নতুন সংস্করণ এসেছে।'], href: '/me/purchases/tools', action: ['Open my tools', 'আমার টুল দেখুন'] },
    'project-update': { text: ['Your Studio project has an update.', 'আপনার স্টুডিও প্রজেক্টে আপডেট আছে।'], href: /^[0-9a-f-]{36}$/.test(role) ? '/me/projects/workspace?id=' + role : '/me/projects', action: ['Open project', 'প্রজেক্ট খুলুন'] },
    // The server accepts only public LogicMaple paths for news.
    news: { text: ['News from LogicMaple.', 'LogicMaple-এর খবর।'], href: /^\/[a-z]/.test(role) ? role : '/', action: ['Open page', 'পাতা খুলুন'] },
  }
  const item = all[notice.kind] ?? { text: ['Account update.', 'অ্যাকাউন্ট আপডেট।'] as const, href: '/me/settings', action: ['Open account', 'অ্যাকাউন্ট খুলুন'] as const }
  return {
    text: item.text[at], href: item.href, action: item.action[at], title: notice.title ?? '',
    changes: (notice.changes ?? '').split(',').flatMap(code => changes[code] ? [changes[code][at]] : []).join(', '),
  }
}

export const deliveryStates: Record<string, Pair> = {
  pending: ['Scheduled', 'নির্ধারিত'], sending: ['Sending', 'পাঠানো হচ্ছে'], sent: ['Sent', 'পাঠানো হয়েছে'], failed: ['Failed', 'ব্যর্থ'],
  bounced: ['Bounced', 'ফেরত এসেছে'], complained: ['Marked as spam', 'স্প্যাম হিসেবে চিহ্নিত'], cancelled: ['Not sent', 'পাঠানো হয়নি'],
}
