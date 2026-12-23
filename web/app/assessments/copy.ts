import {useSettings} from '../store'
export function useCopy(){
  const bn=useSettings().language==='bn'
  return (en:string,b:string)=>bn?b:en
}
