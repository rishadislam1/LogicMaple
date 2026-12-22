import {useCallback,useEffect,useRef,useState} from 'react'
import type {Schema} from '../../articles/model'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {onForget} from './session'

export type Item=Schema['ReadingItem']
type State=Schema['ReadingState']
type Command=Schema['ReadingChange']
const endpoint='/v1/me/reading'
const fetchLibrary=(signal:AbortSignal)=>api.GET(endpoint,{cache:'no-store',signal})

export function useLibrary(title?:string){
  const [state,show]=useState<State>()
  const [status,report]=useState(0)
  const [pending,hold]=useState<Command>()
  const [remote,compare]=useState<State>()
  const [busy,lock]=useState(false)
  const control=useRef<AbortController|null>(null)
  const reset=useCallback(()=>{
    control.current?.abort()
    show(undefined);hold(undefined);compare(undefined);report(401);lock(false)
    try{sessionStorage.removeItem('lm-turn');sessionStorage.removeItem('lm-reading-v1')}catch{/* No storage. */}
  },[])
  const send=useCallback(async(command:Command)=>{
    const signal=control.current?.signal
    if(!signal||signal.aborted)return
    lock(true)
    try{
      const headers=await eligibilityHeaders()
      if(signal.aborted)return
      const {data,response}=await api.POST(endpoint,{headers,signal,body:command,cache:'no-store'})
      if(signal.aborted)return
      if(data){show(data);hold(undefined);compare(undefined);report(200)}
      else if(response.status===409){
        const latest=await fetchLibrary(signal)
        if(signal.aborted)return
        if(!latest.data||latest.data.owner!==command.owner){reset();return}
        if(command.action==='visit'){show(latest.data);report(200);return}
        hold(command);compare(latest.data);report(409)
      }else if([401,403].includes(response.status))reset()
      else if(response.status===400||response.status===413){report(400);hold(undefined);compare(undefined)}
      else throw Error('Save unavailable')
    }catch{
      if(!signal.aborted){
        if(navigator.onLine){
          try{
            const check=await fetchLibrary(signal)
            if(check.response.status===401||check.response.status===403){reset();return}
          }catch{/* Retain this edit in memory while disconnected. */}
        }
        if(!signal.aborted){hold(command);report(503)}
      }
    }finally{if(!signal.aborted)lock(false)}
  },[reset])
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    control.current=controller
    const detach=onForget(reset)
    async function load(){
      if(title&&!document.cookie.split('; ').includes('lm-signed-in=1')){report(401);return}
      const {data,response}=await fetchLibrary(signal)
      if(signal.aborted)return
      if(!data){report(response.status);return}
      if(!title){show(data);report(200);return}
      const path=location.pathname+(location.pathname.startsWith('/countries/')?'?chapter='+new URLSearchParams(location.search).get('chapter'):'')
      const item={path,title,percent:0,collection:'',marks:[]}
      show(data)
      await send({action:'visit',owner:data.owner,expected:data.revision,item,goal:null})
    }
    load().catch(()=>{if(!signal.aborted)report(503)})
    return ()=>{controller.abort();detach()}
  },[reset,title,send])
  useEffect(()=>{
    if(!pending)return
    const retry=()=>{if(!busy&&!remote)void send(pending)}
    const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.addEventListener('online',retry)
    window.addEventListener('beforeunload',leave)
    return ()=>{window.removeEventListener('online',retry);window.removeEventListener('beforeunload',leave)}
  },[pending,remote,busy,send])
  function save(action:string,item:Item|null=null,goal:number|null=null){
    if(state&&!busy&&!pending)void send({action,item,goal,owner:state.owner,expected:state.revision})
  }
  function resolve(local:boolean){
    if(!pending||busy)return
    if(local)void send({...pending,expected:remote?.revision??pending.expected})
    else{if(remote)show(remote);hold(undefined);compare(undefined);report(200)}
  }
  return {state,status,pending,remote,busy,save,resolve}
}
