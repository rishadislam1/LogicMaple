'use client'
import {useCopy} from '../assessments/copy'
import {Discussion} from '../community/thread'

export default function Page(){
  const t=useCopy()
  return <><title>Student experiences | LogicMaple</title>
    <h1 className="sr-only">{t('Student experiences','শিক্ষার্থীর অভিজ্ঞতা')}</h1><Discussion kind="story"/><Discussion kind="experience"/>
  </>
}
