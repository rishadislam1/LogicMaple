import {useState,useEffect,useRef} from 'react'
import {useCopy} from '../assessments/copy'

export function useRequest(){
  const t=useCopy()
  const controller=useRef<AbortController|null>(null)
  const [busy,set]=useState(true)
  const [message,say]=useState('')
  useEffect(()=>()=>controller.current?.abort(),[])
  async function run(action:(signal:AbortSignal)=>Promise<void>){
    controller.current?.abort()
    const current=new AbortController()
    controller.current=current
    set(true);say('')
    try{await action(current.signal)}
    catch(e){
      if(!current.signal.aborted)say(e===401||e===403?t('Sign in with an authorized account.','অনুমোদিত অ্যাকাউন্টে প্রবেশ করুন।'):
        e===429?t('Usage limit reached. Try later.','ব্যবহারের সীমা শেষ। পরে চেষ্টা করুন।'):
        e===400?t('Check your text and remove links or unsupported instructions.','লিংক ও অসমর্থিত নির্দেশনা সরান।'):
        e===409?t('Settings changed. Reload this page.','সেটিংস বদলেছে। পৃষ্ঠা আবার লোড করুন।'):
        t('Tool unavailable. Try again later.','টুল পাওয়া যাচ্ছে না। পরে চেষ্টা করুন।'))
    }finally{if(!current.signal.aborted)set(false)}
  }
  return {run,busy,say,status:<p role="status">{busy?t('Working…','অপেক্ষা করুন…'):message}</p>}
}
