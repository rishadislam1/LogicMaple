'use client'

import { Breadcrumbs } from './ui'
import { useSettings } from './store'

export default function NotFound() {
  const bn = useSettings().language === 'bn'
  return <section className="wrap fallback">
    <title>{bn ? 'পৃষ্ঠা পাওয়া যায়নি | LogicMaple' : 'Page not found | LogicMaple'}</title>
    <Breadcrumbs current="404" />
    <h1>{bn ? 'পৃষ্ঠা পাওয়া যায়নি' : 'Page not found'}</h1>
    <p>{bn ? 'ঠিকানা পরীক্ষা করুন অথবা হোমে ফিরে যান।' : 'Check the address or return home to explore your options.'}</p>
    <a className="action" href="/">{bn ? 'হোমে ফিরুন' : 'Back to home'}</a>
  </section>
}
