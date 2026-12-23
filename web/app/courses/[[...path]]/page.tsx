import {notFound} from 'next/navigation'
import {createDirectoryClient} from '../../api/client'
import {Storefront} from '../storefront'

export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params
  const [first='',second='']=path
  if(path.length>2||second&&!['bundle','instructor','subject'].includes(first)&&second!=='preview')notFound()
  const origin=process.env.PROGRAMME_API_ORIGIN
  const offers=origin?(await createDirectoryClient(origin).GET('/v1/courses',{cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>undefined))?.data:undefined
  const title=offers?.find(o=>o.id===(first==='bundle'?second:first))?.title
  return <><title>{(title||'Academy')+' | LogicMaple'}</title><Storefront key={JSON.stringify(path)} initial={offers} first={first} second={second}/></>
}
