'use client'
import {useCopy} from '../assessments/copy'
import {Discussion} from '../community/thread'

export default function Page(){
  const t=useCopy()
  return <><title>{t('Corrections','সংশোধন')+' | LogicMaple'}</title>
    <h1 className="sr-only">{t('Corrections','সংশোধন')}</h1><Discussion kind="correction"/>
  </>
}
