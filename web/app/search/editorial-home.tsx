'use client'

import { ArrowRight, BookOpen } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createDirectoryClient } from '../api/client'
import { HeroArtwork } from '../brand'
import { useSettings } from '../store'
import { SearchBox } from './search-box'
import { ResultsList } from './workspace'
import { type Initial, type SearchHome } from './model'

const api = createDirectoryClient()

export function EditorialHome({ initial, initialBn }: { initial?: Initial<SearchHome>; initialBn: boolean }) {
  const bn = useSettings().language === 'bn'
  const t = (en: string, local: string) => bn ? local : en
  const [loaded, setContent] = useState<Initial<SearchHome>>()
  const [attempt, retry] = useState(0)
  const content = initial && initialBn === bn && attempt === 0 ? initial : loaded
  useEffect(() => {
    if (initial && initialBn === bn && attempt === 0) return
    const controller = new AbortController()
    api.GET('/v1/search/home', { params: { query: { locale: bn ? 'bn' : 'en' } }, signal: controller.signal })
      .then(({ data, response }) => { if (!controller.signal.aborted) setContent({ data, status: response.status }) })
      .catch(() => { if (!controller.signal.aborted) setContent({ status: 503 }) })
    return () => controller.abort()
  }, [attempt, bn, initial, initialBn])
  const shelves = content?.data && [
    { key: 'closing-soon', title: t('Closing in the next 30 days', 'আগামী ৩০ দিনের মধ্যে শেষ হবে'), items: content.data.closingSoon },
    { key: 'scholarship-opportunities', title: t('Scholarship opportunities', 'বৃত্তির সুযোগ'), items: content.data.scholarships },
    { key: 'country-guides', title: t('Country guides', 'দেশের নির্দেশিকা'), items: content.data.countryGuides },
  ]

  return <div className="wrap editorial-home">
    <section className="hero editorial-hero">
      <div className="copy">
        <h1>{t('Learn a skill. Automate a task. Build a website.', 'দক্ষতা শিখুন। কাজ সহজ করুন। ওয়েবসাইট বানান।')}</h1>
        <p>{t('Explore European degrees, take practical courses, or work with LogicMaple to build software for your business.',
          'ইউরোপের ডিগ্রি খুঁজুন, ব্যবহারিক কোর্স করুন অথবা LogicMaple-এর সঙ্গে আপনার ব্যবসার সফটওয়্যার তৈরি করুন।')}</p>
        <a className="editorial-link" href="#free-learning">{t('Explore learning', 'শেখার সুযোগ')} <ArrowRight size={16} aria-hidden/></a>
      </div>
      <HeroArtwork/>
    </section>

    <section className="programme-discovery" aria-labelledby="programme-finder-title">
      <div><h2 id="programme-finder-title">{t('Find a European programme', 'ইউরোপের প্রোগ্রাম খুঁজুন')}</h2>
        <p>{t('Browse published degrees, compare requirements and follow official application links.',
          'প্রকাশিত ডিগ্রি দেখুন, শর্ত তুলনা করুন ও অফিসিয়াল আবেদন লিংক অনুসরণ করুন।')}</p></div>
      <SearchBox programme/>
    </section>

    {!content ? <p className="home-feed-state" role="status">{t('Loading catalogue highlights…', 'ক্যাটালগের নির্বাচিত তথ্য লোড হচ্ছে…')}</p> :
      !content.data && <p className="home-feed-state" role="status">{t('Catalogue highlights are temporarily unavailable.', 'ক্যাটালগের নির্বাচিত তথ্য সাময়িকভাবে পাওয়া যাচ্ছে না।')}{' '}
        <button className="editorial-link" onClick={() => { setContent(undefined); retry(value => value + 1) }}>{t('Try again', 'আবার চেষ্টা করুন')}</button>
      </p>}
    {shelves?.filter(shelf => shelf.items.length > 0).map(shelf => <section className="editorial-shelf" key={shelf.key} aria-labelledby={shelf.key}>
      <h2 id={shelf.key}>{shelf.title}</h2>
      <ResultsList items={shelf.items} bn={bn}/>
    </section>)}
    <section className="editorial-shelf featured-learning" id="free-learning" aria-labelledby="learning-title">
      <h2 id="learning-title">{t('Featured free learning', 'নির্বাচিত বিনামূল্যের শেখা')}</h2>
      <article>
        <BookOpen size={25} aria-hidden/>
        <div><h3>{t('How to read an application deadline', 'আবেদনের সময়সীমা কীভাবে পড়বেন')}</h3>
          <p>{t('Find the round for your applicant category. Read its deadline and time zone on the university’s official page. For a rolling round, confirm that applications are still being accepted before preparing documents.',
            'আপনার আবেদনকারী বিভাগের পর্ব খুঁজুন। বিশ্ববিদ্যালয়ের অফিসিয়াল পৃষ্ঠায় শেষ সময় ও সময় অঞ্চল দেখুন। চলমান পর্বে কাগজপত্র তৈরির আগে আবেদন নেওয়া হচ্ছে কি না নিশ্চিত করুন।')}</p>
          <a href="/search?kind=programmes&openNow=true&sort=closing">{t('Find open application rounds', 'আবেদন চলছে এমন পর্ব খুঁজুন')}</a>
        </div>
      </article>
    </section>
  </div>
}
