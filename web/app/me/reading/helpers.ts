import {useSettings} from '../../store'
export function useText(){
  const bn=useSettings().language==='bn'
  return (en:string,local:string)=>bn?local:en
}
export function download(name:string,content:string,type:string){
  const href=URL.createObjectURL(new Blob([content],{type}))
  const link=document.createElement('a')
  link.href=href;link.download=name;link.click()
  setTimeout(()=>URL.revokeObjectURL(href),1000)
}
