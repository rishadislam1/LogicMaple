'use client'

import { useSettings } from './store'
import { Breadcrumbs } from './ui'

export default function ErrorPage({ reset }: { reset: () => void }) {
  const bn = useSettings().language === 'bn'
  return <section className="wrap fallback">
    <title>Page unavailable | LogicMaple</title>
    <Breadcrumbs current={bn ? 'সমস্যা' : 'Error'} />
    <h1 role="alert">{bn ? 'পৃষ্ঠা লোড করা যায়নি' : 'We couldn’t load this page'}</h1>
    <button className="action" onClick={reset}>{bn ? 'আবার চেষ্টা করুন' : 'Try again'}</button>
  </section>
}
