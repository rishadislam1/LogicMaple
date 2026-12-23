'use client'
import {useState} from 'react'
import {useSettings} from '../store'
import {api,eligibilityHeaders} from '../eligibility/client'
import './updates.css'

// The token arrives in the URL fragment, which browsers never send to a server or in a referrer.
export function Unsubscribe(){
  const bn=useSettings().language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [state,go]=useState<'ask'|'busy'|'done'|'invalid'|'failed'>('ask')
  async function stop(){
    const token=location.hash.slice(1)
    if(!/^[0-9a-f]{48}$/.test(token)){go('invalid');return}
    go('busy')
    try{
      const r=await api.POST('/v1/notifications/unsubscribe',{headers:await eligibilityHeaders(),body:{token}})
      if(!r.response.ok)throw Error()
      history.replaceState(null,'',location.pathname)
      go('done')
    }catch{go('failed')}
  }
  return <section className="updates"><title>{t('Unsubscribe','ইমেইল বন্ধ করুন')+' | LogicMaple'}</title><meta name="robots" content="noindex"/>
    <h1>{t('Unsubscribe from email','ইমেইল বন্ধ করুন')}</h1>
    {state==='done'?<p role="status">{t('Notification email is off. Your inbox still receives updates.','বিজ্ঞপ্তির ইমেইল বন্ধ হয়েছে। ইনবক্সে আপডেট আসতে থাকবে।')}</p>:<>
      <p>{t('This stops every LogicMaple notification email. Sign-in and recovery codes still arrive when you request them.','এতে LogicMaple-এর সব বিজ্ঞপ্তি ইমেইল বন্ধ হবে। আপনি চাইলে সাইন ইন ও পুনরুদ্ধারের কোড আসবে।')}</p>
      <button disabled={state==='busy'} onClick={stop}>{t('Stop notification email','বিজ্ঞপ্তির ইমেইল বন্ধ করুন')}</button>
      {state==='invalid'&&<p role="alert">{t('This link is incomplete. Open it from the email again, or use your settings.','লিংকটি অসম্পূর্ণ। ইমেইল থেকে আবার খুলুন, অথবা সেটিংস ব্যবহার করুন।')}</p>}
      {state==='failed'&&<p role="alert">{t('Could not unsubscribe. Try again.','বন্ধ করা যায়নি। আবার চেষ্টা করুন।')}</p>}</>}
    <nav aria-label={t('Notifications','বিজ্ঞপ্তি')}><a href="/me/settings/notifications">{t('Choose topics instead','বিষয় বেছে নিন')}</a></nav>
  </section>
}
