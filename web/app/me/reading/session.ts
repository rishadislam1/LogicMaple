const signal='lm-reader-reset'
export function forgetReading(){
  window.dispatchEvent(new Event(signal))
  try{
    localStorage.setItem(signal,crypto.randomUUID())
    localStorage.removeItem(signal)
  }catch{/* Storage may be blocked. */}
  if(typeof BroadcastChannel!=='undefined'){
    const bus=new BroadcastChannel(signal)
    bus.postMessage('reset')
    bus.close()
  }
}
export function onForget(reset:()=>void){
  const bus=typeof BroadcastChannel!=='undefined'?new BroadcastChannel(signal):null
  const storage=(event:StorageEvent)=>{if(event.key===signal)reset()}
  const restore=(event:PageTransitionEvent)=>{if(event.persisted)location.reload()}
  bus?.addEventListener('message',reset)
  window.addEventListener(signal,reset)
  window.addEventListener('storage',storage)
  window.addEventListener('pageshow',restore)
  return ()=>{
    bus?.close()
    window.removeEventListener(signal,reset)
    window.removeEventListener('storage',storage)
    window.removeEventListener('pageshow',restore)
  }
}
