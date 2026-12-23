'use client'
import {useState,useEffect,type ReactNode} from 'react'
import {onForget} from '../me/reading/session'
import {useCopy} from '../assessments/copy'
import '../courses/academy.css'
import './tools.css'

export function Private({children}:{children:ReactNode}){
  const [forgot,set]=useState(false)
  const t=useCopy()
  useEffect(()=>onForget(()=>set(true)),[])
  return <section className="academy lm-tools">{forgot?<p role="status">{t('Session changed. Reload to continue.','সেশন বদলেছে। আবার লোড করুন।')}</p>:children}</section>
}
