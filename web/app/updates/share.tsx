'use client'
import {useSyncExternalStore} from 'react'
import {useSettings} from '../store'
import {whatsapp} from './links'

const none=()=>()=>{}
export function ShareWhatsApp({path,title}:{path:string;title:string}){
  const bn=useSettings().language==='bn'
  const origin=useSyncExternalStore(none,()=>location.origin,()=>'')
  const href=whatsapp(origin,path,title)
  return href?<a className="share-public" style={{display:'inline-flex',alignItems:'center',minHeight:44,textDecoration:'underline'}}
    href={href} target="_blank" rel="noopener noreferrer">{bn?'WhatsApp-এ শেয়ার':'Share on WhatsApp'}
    <span className="sr">{bn?' (নতুন ট্যাবে খোলে)':' (opens in a new tab)'}</span></a>:null
}
