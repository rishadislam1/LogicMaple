import {notFound} from 'next/navigation'
import {createDirectoryClient} from '../../api/client'
import {Shelf,Reader} from '../reader'

type Props={params:Promise<{route?:string[]}>,searchParams:Promise<{q?:string,page?:string}>}
export default async function Page({params,searchParams}:Props){
  const {route=[]}=await params
  const {q='',page}=await searchParams
  const [id,lesson]=route
  const origin=process.env.PROGRAMME_API_ORIGIN
  const client=createDirectoryClient(origin)
  const options={cache:'no-store' as const,signal:AbortSignal.timeout(6000)}
  if(!id){
    const query={q:String(q).slice(0,100),page:Math.max(0,Math.min(10000,Math.floor(Number(page)||0)))}
    const initial=origin?(await client.GET('/v1/tutorials',{...options,params:{query}}).catch(()=>undefined))?.data:undefined
    return <><title>Free tutorials | LogicMaple</title><Shelf key={JSON.stringify(query)} query={query} initial={initial}/></>
  }
  if(route.length>2||route.some(v=>!/^\w{8}-(?:\w{4}-){3}\w{12}$/.test(v)))notFound()
  const result=origin?await client.GET('/v1/tutorials/{id}',{...options,params:{path:{id}}}).catch(()=>undefined):undefined
  const book=result?.data?.book
  const current=book?.parts.flatMap(p=>p.chapters.flatMap(c=>c.pages)).find(p=>p.id===lesson)
  if(result?.response.status===404||(book&&lesson&&!current))notFound()
  return <><title>{[current?.title,book?.title||'Tutorials','LogicMaple'].filter(Boolean).join(' | ')}</title>
    <Reader key={route.join('/')} id={id} lesson={lesson} initial={book}/></>
}
