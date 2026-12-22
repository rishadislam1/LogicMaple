'use client'
import {useText,download} from './helpers'
import {api} from '../../eligibility/client'
import type {useLibrary} from './use-library'
import {useState} from 'react'
import './library.css'

export function Sync({sync}:{sync:ReturnType<typeof useLibrary>}){
  const t=useText()
  const {pending,remote,status,busy,resolve}=sync
  if(!pending)return <p role="status">{busy?t('Syncing…','সংরক্ষণ হচ্ছে…'):status===400?t('Check the entry or free up library space.','তথ্য যাচাই করুন বা জায়গা খালি করুন।'):status===200?t('Synced','সংরক্ষিত'):''}</p>
  const newer=remote?.library.history.find(x=>x.item.path===pending.item?.path)?.item
  return <div role="alert">
    <p>{remote?t('Another device changed your library. Choose which edit to keep.','অন্য যন্ত্রে পরিবর্তন হয়েছে। কোনটি রাখবেন?'):
      t('Unsynced edit held in this tab. Stay here until reconnected.','পরিবর্তন এই ট্যাবে আছে। সংযোগ না আসা পর্যন্ত এখানে থাকুন।')}</p>
    {remote&&<details><summary>{t('Compare changes','তুলনা করুন')}</summary>
      <p>{t('This device','এই যন্ত্র')}</p><pre>{JSON.stringify(pending.item??pending.goal??pending.action,null,2)}</pre>
      <p>{t('Server','সার্ভার')}</p><pre>{JSON.stringify(pending.item?newer??null:remote.library.goal,null,2)}</pre></details>}
    <button disabled={busy} onClick={()=>resolve(true)}>{remote?t('Apply my edit','আমার পরিবর্তন রাখুন'):t('Retry','আবার চেষ্টা')}</button>
    <button disabled={busy} onClick={()=>resolve(false)}>{remote?t('Keep server copy','সার্ভারেরটি রাখুন'):t('Discard edit','বাতিল করুন')}</button>
  </div>
}
export function Offline({path}:{path:string}){
  const [failed,fail]=useState(false)
  const t=useText()
  if(!path.startsWith('/tutorials/27000000-0000-4000-8000-000000000000/'))return null
  async function save(){
    fail(false)
    try{
      const page=path.split('/').pop()!
      const result=await api.GET('/v1/me/reading/offline/{page}',{params:{path:{page}},cache:'no-store',parseAs:'text'})
      if(result.data)download('LogicMaple-'+page+'.txt',result.data,'text/plain;charset=utf-8')
      else fail(true)
    }catch{fail(true)}
  }
  return <><button type="button" onClick={save}>{t('Download free page','বিনামূল্যে পাতা নামান')}</button>
    {failed&&<p role="alert">{t('Offline copy unavailable. Check access and connection.','অফলাইন কপি পাওয়া যায়নি।')}</p>}</>
}
