'use client'
import {useState} from 'react'
import {Offline,Sync} from './shared'
import {download,useText} from './helpers'
import {useLibrary} from './use-library'

export default function Page(){
  const t=useText()
  const sync=useLibrary()
  const {state,busy,status,save,pending}=sync
  const [tab,filter]=useState(0)
  const [collection,pick]=useState('')
  const heading=t('My reading library','আমার পাঠাগার')
  if(!state)return <section className="personal shelf"><title>{heading}</title><h1>{heading}</h1>
    {!status?<p role="status">{t('Loading…','লোড হচ্ছে…')}</p>:[401,403].includes(status)?
      <a href="/auth/sign-in">{t('Sign in to view your library','পাঠাগার দেখতে সাইন ইন করুন')}</a>:
      <button onClick={()=>location.reload()}>{t('Unavailable. Retry','আবার চেষ্টা করুন')}</button>}</section>
  const {history,goal}=state.library
  const finished=history.filter(x=>Number(x.item.percent)===100).length
  const items=history.filter(({item})=>[true,!!item.collection&&(!collection||collection===item.collection),item.marks.length>0,Number(item.percent)===100][tab])
  const resume=history.find(x=>Number(x.item.percent)<100)
  return <section className="personal shelf"><title>{heading+' | LogicMaple'}</title>
    <header><p>LogicMaple / {t('Private','ব্যক্তিগত')}</p><h1>{heading}</h1>
      <p>{t('Completed pages','সম্পূর্ণ পাতা')} · {finished}{Number(goal)>0?' / '+goal:''}</p>
      {Number(goal)>0&&<progress aria-label={t('Reading goal','পড়ার লক্ষ্য')} value={Math.min(finished,Number(goal))} max={Number(goal)}/>}
      {resume&&<p><a href={resume.item.path+'#resume'}>{t('Resume','আবার পড়ুন')} · {resume.item.title} →</a></p>}</header>
    <Sync sync={sync}/>
    <form key={goal} onSubmit={e=>{e.preventDefault();save('goal',null,Number(new FormData(e.currentTarget).get('pages')))}}>
      <label>{t('Page goal','পাতার লক্ষ্য')}<input required type="number" name="pages" min={0} max={1000} defaultValue={goal}/></label>
      <button disabled={busy||!!pending}>{t('Set goal','লক্ষ্য রাখুন')}</button>
    </form>
    <nav aria-label={heading}>{[t('Recently read','সম্প্রতি পড়া'),t('Saved','সংরক্ষিত'),t('Annotated','নোটসহ'),t('Completed','সম্পূর্ণ')].map((label,i)=>
      <button key={i} aria-pressed={tab===i} onClick={()=>{filter(i);pick('')}}>{label}</button>)}</nav>
    {tab===1&&<label>{t('Collection','সংগ্রহ')}<select value={collection} onChange={e=>pick(e.target.value)}>
      <option value="">{t('All','সব')}</option>{[...new Set(history.map(x=>x.item.collection).filter(Boolean))].map(c=><option key={c}>{c}</option>)}</select></label>}
    {!items.length&&<p>{t('Nothing here yet.','এখনো কিছু নেই।')} <a href="/tutorials">{t('Browse tutorials','টিউটোরিয়াল দেখুন')}</a></p>}
    {items.map(({item,at})=><article key={item.path}>
      <small><time dateTime={at}>{at.slice(0,10)}</time> · {item.percent}% {item.collection}</small>
      <h2><a href={item.path+'#resume'}>{item.title}</a></h2>
      {item.marks.map(mark=><blockquote key={mark.id}><mark data-colour={mark.colour}>{mark.quote}</mark> {mark.note}</blockquote>)}
      <Offline path={item.path}/>
      <button disabled={busy||!!pending} onClick={()=>{if(confirm(t('Delete this page history, bookmark and notes?','এই পাতার ইতিহাস, বুকমার্ক ও নোট মুছবেন?')))save('delete',item)}}>{t('Delete entry','মুছুন')}</button>
    </article>)}
    <footer><p>{t('Downloaded files stay on this device after sign-out.','নামানো ফাইল সাইন আউটের পরও যন্ত্রে থাকবে।')}</p>
      <button onClick={()=>download('reading-library.json',JSON.stringify(state.library,null,2),'application/json')}>{t('Export library','পাঠাগার রপ্তানি')}</button>
      <button disabled={busy||!!pending} onClick={()=>{if(confirm(t('Permanently delete your reading history, goals, bookmarks and notes?','সব ইতিহাস, লক্ষ্য, বুকমার্ক ও নোট স্থায়ীভাবে মুছবেন?')))save('clear')}}>{t('Clear library','সব মুছুন')}</button></footer>
  </section>
}
