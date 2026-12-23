'use client'
import {Natural} from './natural'
import {useCopy} from '../assessments/copy'
import '../courses/academy.css'

export default function Page(){
  const t=useCopy()
  const title=t('Free student tools','বিনামূল্যে শিক্ষার্থী টুল')
  return <section className="academy"><title>{title+' | LogicMaple'}</title>
    <header className="academy-hero"><strong>LogicMaple</strong><h1>{title}</h1>
      <a href="/me/tools">{t('Ask about a programme, prepare drafts and plan your study','প্রোগ্রাম সম্পর্কে প্রশ্ন করুন, খসড়া ও পড়াশোনার পরিকল্পনা তৈরি করুন')} →</a>
    </header>
    <Natural/>
    <nav><a href="/search">{t('Search','অনুসন্ধান')}</a><a href="/tools/eligibility">{t('Eligibility','যোগ্যতা')}</a>
      <a href="/tools/grades">{t('Grades','গ্রেড')}</a><a href="/tools/costs">{t('Costs','খরচ')}</a></nav>
  </section>
}
