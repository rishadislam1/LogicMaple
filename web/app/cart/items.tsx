'use client'
import {go} from '../go'
import {useState} from 'react'
import type {Schema} from '../articles/model'
import {useSettings} from '../store'

import {cart,key} from './model'
export function AddItem({offer}:{offer:Schema['CourseOffer']}){
  const bn=useSettings().language==='bn'
  const [error,say]=useState('')
  return <><button className="primary" onClick={()=>{
    try{
      const items=cart()
      if(!items.some(i=>i.id===offer.id)){
        if(items.length>=30){say(bn?'কার্ট পূর্ণ':'Cart is full');return}
        sessionStorage.setItem(key,JSON.stringify([...items,{kind:offer.includes.length?2:1,id:offer.id}]))
      }
      go('/cart')
    }catch{say(bn?'কার্ট খুলতে সমস্যা':'Cart unavailable. Allow tab storage.')}
  }}>{bn?'কার্টে রাখুন':'Add to cart'}</button>{error&&<p role="alert">{error}</p>}</>
}
