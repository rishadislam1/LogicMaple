'use client'

import { useEffect, useState } from 'react'
import { ArrowRight, ChevronDown, Download, GraduationCap, Wrench } from 'lucide-react'
import { useCountriesQuery, useSettings } from './store'
import { topics } from './topics'
import { SearchField } from './ui'
import { Workshop } from './workshop'

const issues = {
  session: ['Your session has expired. Reload the page.', 'সেশনের মেয়াদ শেষ। পৃষ্ঠাটি আবার লোড করুন।'],
  denied: ['You don’t have access to this directory.', 'এই তালিকা দেখার অনুমতি নেই।'],
  busy: ['Too many searches. Please wait and try again.', 'একটু অপেক্ষা করে আবার চেষ্টা করুন।'],
  offline: ['Check your internet connection.', 'ইন্টারনেট সংযোগ পরীক্ষা করুন।'],
  unavailable: ['Country search is unavailable right now.', 'এখন দেশ খোঁজা যাচ্ছে না।'],
}

function Results({ query }: { query: string }) {
  const i = useSettings().language === 'bn' ? 1 : 0
  const { data, isFetching, error, refetch } = useCountriesQuery(undefined, { refetchOnMountOrArgChange: true })
  if (isFetching) return <p role="status">{i ? 'খোঁজা হচ্ছে…' : 'Searching countries…'}</p>
  if (error || !data) {
    const issue = typeof error === 'string' ? error : 'unavailable'
    return <p role="alert">{issues[issue][i]}{' '}
      {issue !== 'denied' && <button className="retry" onClick={() => issue === 'session' ? location.reload() : refetch()}>
        {i ? 'আবার চেষ্টা করুন' : 'Try again'}</button>}</p>
  }
  const matches = data.filter(c => [c.english, c.bangla, c.code].some(value => value.toLowerCase().includes(query.toLowerCase())))
  if (!matches.length) return <p role="status">{!data.length
    ? (i ? 'এখনও কোনো দেশ প্রকাশিত হয়নি।' : 'No countries have been published yet.')
    : (i ? 'অন্য দেশের নাম দিয়ে চেষ্টা করুন।' : 'No matches. Try another country or code.')}</p>
  const collator = new Intl.Collator(i ? 'bn' : 'en')
  matches.sort((a, b) => collator.compare(i ? a.bangla : a.english, i ? b.bangla : b.english))
  return <div role="status">
    <ul>{matches.map(c => <li key={c.code}>{i ? c.bangla : c.english} ({c.code})</li>)}</ul>
    <p>{i ? 'বিশ্ববিদ্যালয়ের ওয়েবসাইটে যোগ্যতা ও সময়সীমা যাচাই করুন।' : 'Check programme requirements and deadlines on each university’s official site.'}</p>
  </div>
}

function StudySearch() {
  const bn = useSettings().language === 'bn'
  const [value, setValue] = useState('')
  const [query, setQuery] = useState<string>()
  return <section className="study" aria-labelledby="study-title">
    <div className="studyIntro"><GraduationCap aria-hidden size={40} strokeWidth={1.6} />
      <div><h2 id="study-title">{topics[0].title[bn ? 1 : 0]}</h2>
        <p>{bn ? 'প্রথমে একটি দেশ খুঁজুন।' : 'Start with a country you’d like to study in.'}</p>
      </div>
    </div>
    <SearchField value={value} label={bn ? 'দেশের নাম বা কোড' : 'Country or code'}
      onChange={text => { setValue(text); setQuery(undefined) }} submit={() => setQuery(value.trim())}
      error={query === '' ? (bn ? 'দেশের নাম বা কোড লিখুন।' : 'Enter a country or code.') : undefined} />
    {query && <div className="results"><Results query={query} /></div>}
  </section>
}

function Guide() {
  const i = useSettings().language === 'bn' ? 1 : 0
  useEffect(() => {
    const reveal = () => {
      const item = document.getElementById(location.hash.slice(1))
      if (item instanceof HTMLDetailsElement) {
        item.open = true
        item.querySelector('summary')?.focus({ preventScroll: true })
        item.scrollIntoView({ block: 'nearest' })
      }
    }
    function repeatLink(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (link?.hash && link.hash === location.hash && !event.ctrlKey && !event.metaKey) reveal()
    }
    reveal()
    window.addEventListener('hashchange', reveal)
    document.addEventListener('click', repeatLink)
    return () => {
      window.removeEventListener('hashchange', reveal)
      document.removeEventListener('click', repeatLink)
    }
  }, [])
  const brief = i ? 'লক্ষ্য\n\nব্যবহারকারী\n\nপ্রয়োজনীয় কাজ\n\nসময়সীমা\n\nবাজেট' : 'Project goal\n\nAudience\n\nEssential tasks\n\nTarget date\n\nBudget'
  return <section className="guide" id="guide" aria-labelledby="guide-title">
    <h2 id="guide-title">{i ? 'কোথা থেকে শুরু করবেন' : 'Where to start'}</h2>
    <div>{topics.map(topic => <details id={topic.id} key={topic.id}>
      <summary><topic.icon aria-hidden size={23} /><span>{topic.name[i]}</span><ChevronDown aria-hidden size={20} /></summary>
      <h3>{topic.title[i]}</h3><p>{topic.text[i]}</p>
      {topic.id === 'explore' && <a href="/countries">{i ? 'পড়াশোনার গন্তব্য দেখুন' : 'Browse study destinations'}</a>}
      {topic.id === 'studio' && <a download="LogicMaple-brief.txt" href={'data:text/plain;charset=utf-8,' + encodeURIComponent(brief)}>
        <Download size={16} aria-hidden />{i ? 'প্রকল্পের ফরম ডাউনলোড করুন' : 'Download a project brief template'}</a>}
    </details>)}</div>
  </section>
}

export default function Home() {
  const bn = useSettings().language === 'bn'
  return <div className="wrap">
    <title>LogicMaple | Intelligent and sustainable growth</title>
    <section className="hero">
      <div className="copy">
        <h1>{bn ? 'দক্ষতা শিখুন। কাজ সহজ করুন। ওয়েবসাইট বানান।' : 'Learn a skill. Automate a task. Build a website.'}</h1>
        <p>{bn ? 'ইউরোপের ডিগ্রি খুঁজুন, ব্যবহারিক কোর্স করুন অথবা LogicMaple-এর সঙ্গে আপনার ব্যবসার সফটওয়্যার তৈরি করুন।' : 'Explore European degrees, take practical courses, or work with LogicMaple to build software for your business.'}</p>
        <div className="actions">
          <a className="action" href="#academy">{bn ? 'শেখার সুযোগ' : 'Explore learning'}<ArrowRight aria-hidden size={19} /></a>
          <a className="action secondary" href="#tools"><Wrench aria-hidden size={17} />{bn ? 'টুলস দেখুন' : 'Browse tools'}</a>
        </div>
      </div>
      <Workshop />
    </section>
    <StudySearch />
    <Guide />
  </div>
}
