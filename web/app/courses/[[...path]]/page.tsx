import {notFound} from 'next/navigation'
import {createDirectoryClient} from '../../api/client'
import {Storefront} from '../storefront'
import {JsonLd} from '../../discovery/json-ld'

// Next reads this export from the page file.
// eslint-disable-next-line react-refresh/only-export-components
export const metadata={description:'Practical courses and bundles from LogicMaple, with free previews and one-time purchase.'}

export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params
  const [first='',second='']=path
  if(path.length>2||second&&!['bundle','instructor','subject'].includes(first)&&second!=='preview')notFound()
  const origin=process.env.PROGRAMME_API_ORIGIN
  const offers=origin?(await createDirectoryClient(origin).GET('/v1/courses',{cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>undefined))?.data:undefined
  const offer=offers?.find(o=>o.id===(first==='bundle'?second:first))
  const title=offer?.title
  return <>{offer&&<JsonLd data={{'@context':'https://schema.org','@type':'Course',name:offer.title,description:offer.summary,
    provider:{'@type':'Organization',name:'LogicMaple'}}}/>}<title>{(title||'Academy')+' | LogicMaple'}</title><Storefront key={JSON.stringify(path)} initial={offers} first={first} second={second}/></>
}
