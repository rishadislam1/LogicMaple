import {notFound} from 'next/navigation'
import {createDirectoryClient} from '../../api/client'
import {Hub} from '../hub'

type Props={params:Promise<{route?:string[]}>;searchParams:Promise<Record<string,string|undefined>>}
export default async function Page({params,searchParams}:Props){
  const {route=[]}=await params
  const [view='browse',value='']=route
  if(route.length>2||!['browse','category','topic','channel','playlist','search','watch'].includes(view)||
    (view==='watch'&&!value)||(['search','browse'].includes(view)&&value))notFound()
  const q=await searchParams
  const origin=process.env.PROGRAMME_API_ORIGIN
  const initial=origin?(await createDirectoryClient(origin).GET('/v1/videos',{cache:'no-store',signal:AbortSignal.timeout(5000)}).catch(()=>undefined))?.data:undefined
  const title=view==='watch'?initial?.videos.find(x=>x.id===value)?.title:undefined
  return <><title>{(title||'Free videos')+' | LogicMaple'}</title>
    <Hub key={JSON.stringify([route,q])} initial={initial} view={view} value={value} query={String(q.q??'').slice(0,140)}
      playlist={String(q.list??'')} start={q.t===undefined?undefined:Math.max(0,Math.min(86400,Math.floor(Number(q.t)||0)))}/></>
}
