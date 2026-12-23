'use client'
import {useEffect,useState} from 'react'
import {detail} from '../saved/model'
import {useSettings} from '../store'
import {api} from '../eligibility/client'
import {Private} from '../tools/private'
import {useCopy} from '../assessments/copy'
import '../site/site.css'

export default function Page(){return <Private><Home/></Private>}

async function overview(signal:AbortSignal,language:string){
  const options={signal,cache:'no-store' as const}
  const profile=await api.GET('/v1/auth/me',options)
  if(!profile.data)throw profile.response.status
  async function read<T>(promise:Promise<{data?:T}>){
    try{return (await promise).data}catch{return undefined}
  }
  const [saved,dates,plans,courses]=await Promise.all([
    read(api.GET('/v1/admissions/saved',options)),read(api.GET('/v1/admissions/deadlines',options)),
    read(api.GET('/v1/admissions/applications',options)),read(api.GET('/v1/courses/learning',options))])
  const [reading,videos,catalogue,notices]=await Promise.all([
    read(api.GET('/v1/me/reading',options)),read(api.GET('/v1/videos/me',options)),
    read(api.GET('/v1/videos',options)),read(api.GET('/v1/notifications',options))])
  const choices=saved&&await Promise.all(saved.list.choices.slice(0,3).map(async ({target,note})=>{
    const item=await read(detail(target,language,signal,true).then(data=>({data})))
    return item?.title||note||target.kind+' · '+target.key
  }))
  const now=Date.now()
  const upcoming=dates?.items.filter(x=>x.tracked&&x.details.status!=='cancelled'&&x.instant&&Date.parse(x.instant)>=now)
    .sort((a,b)=>Date.parse(a.instant!)-Date.parse(b.instant!))
  return {name:profile.data.displayName,choices,saved:saved?.list,upcoming,plans,courses,reading:reading?.library.history.filter(x=>Number(x.item.percent)<100),
    videos:catalogue?videos?.preferences.history.flatMap(id=>catalogue.videos.filter(v=>v.id===id&&v.visible)):undefined,notices:notices?.items.filter(n=>!n.read)}
}

function Home(){
  const t=useCopy()
  const {language}=useSettings()
  const [retry,reload]=useState(0)
  const [state,set]=useState<Awaited<ReturnType<typeof overview>>|number>(0)
  useEffect(()=>{
    const c=new AbortController()
    overview(c.signal,language).then(x=>{if(!c.signal.aborted)set(x)}).catch(e=>{if(!c.signal.aborted)set(typeof e==='number'?e:503)})
    return ()=>c.abort()
  },[retry,language])
  const title=t('Student home','শিক্ষার্থী পাতা')
  const refresh=<button onClick={()=>{set(0);reload(retry+1)}}>{t('Refresh','হালনাগাদ')}</button>
  if(typeof state==='number')return <><title>{title+' | LogicMaple'}</title><h1>{title}</h1>
    {state===0?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:state===401||state===403?
      <a href="/auth/sign-in">{t('Sign in to see your home','নিজের পাতা দেখতে সাইন ইন করুন')}</a>:<p role="alert">{t('Unable to load','লোড হয়নি')} {refresh}</p>}</>
  const {name,choices,saved,upcoming,plans,courses,reading,videos,notices}=state
  const next=upcoming?.length?['/deadlines',t('Check your next deadline','পরবর্তী সময়সীমা দেখুন')]:
    plans?.length?['/me/applications',t('Review your application steps','আবেদনের ধাপ দেখুন')]:
    courses?.some(c=>Number(c.completed)<Number(c.total))?['/me/learning',t('Continue your course','কোর্স চালিয়ে যান')]:
    saved?.choices.length?['/me/saved',t('Compare saved opportunities','সংরক্ষিত সুযোগ তুলনা করুন')]:
    reading?.length?['/me/reading',t('Continue reading','পড়া চালিয়ে যান')]:['/search',t('Find your first programme','প্রোগ্রাম খুঁজুন')]
  const sections:[string,string,string[]|undefined,string][]=[
    ['/deadlines',t('Upcoming deadlines','আসন্ন সময়সীমা'),upcoming?.map(x=>x.details.title+' · '+x.written+' · '+x.details.zone),t('Track a dated round','সময়সীমা অনুসরণ করুন')],
    ['/me/applications',t('Applications','আবেদন'),plans?.map(x=>x.plan.details.target+' · '+x.plan.details.status),t('Start a plan','পরিকল্পনা শুরু করুন')],
    ['/me/saved',t('Saved opportunities','সংরক্ষিত সুযোগ'),saved&&choices&&[...choices,...saved.searches.map(x=>x.name)],t('Save a programme or search','প্রোগ্রাম বা অনুসন্ধান সংরক্ষণ করুন')],
    ['/me/inbox',t('Unread reminders','অপঠিত অনুস্মারক'),notices?.map(x=>x.title||x.kind),t('No unread updates','নতুন বার্তা নেই')],
    ['/me/learning',t('My courses','আমার কোর্স'),courses?.map(x=>x.title+' · '+x.completed+'/'+x.total),t('No courses yet','কোর্স নেই')],
    ['/me/reading',t('Reading queue','পড়ার তালিকা'),reading?.map(x=>x.item.title+' · '+x.item.percent+'%'),t('No unfinished reading','অসমাপ্ত পাঠ নেই')],
    ['/me/videos',t('Video history','ভিডিও ইতিহাস'),videos?.map(x=>x.title),t('No recent videos','সাম্প্রতিক ভিডিও নেই')]]
  return <><title>{title+' | LogicMaple'}</title><header className="academy-hero"><strong>{title}</strong>
    <h1>{t('Welcome','স্বাগতম')} {name}</h1><a href={next[0]}>{next[1]} →</a></header>
    <nav><a href="/me/profile">{t('Profile','প্রোফাইল')}</a><a href="/me/files">{t('Files','নথি')}</a>
      <a href="/me/tools">{t('Student tools','শিক্ষার্থী টুল')}</a><a href="/me/orders">{t('Orders','অর্ডার')}</a>
      <a href="/me/settings">{t('Settings','সেটিংস')}</a><a href="/me/support">{t('Support','সহায়তা')}</a>{refresh}</nav>
    <div className="academy-grid">{sections.map(([href,label,rows,empty])=><article key={href}><h2><a href={href}>{label} →</a></h2>
      {!rows?<p role="status">{t('Unavailable. Refresh to retry.','পাওয়া যায়নি। আবার চেষ্টা করুন।')}</p>:rows.length?
        <ul>{rows.slice(0,3).map((row,i)=><li key={i}>{row}</li>)}</ul>:<p>{empty}</p>}</article>)}</div>
  </>
}
