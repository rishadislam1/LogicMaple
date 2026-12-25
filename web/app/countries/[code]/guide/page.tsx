import {Guide} from '../../../tools/costs/guide'
import {createDirectoryClient} from '../../../api/client'

export default async function Page({params,searchParams}:{params:Promise<{code:string}>;searchParams:Promise<{chapter?:string}>}){
  const country=(await params).code.toUpperCase()
  const {chapter}=await searchParams
  const origin=process.env.PROGRAMME_API_ORIGIN
  const initial=origin?(await createDirectoryClient(origin).GET('/v1/admissions/guides',{
    params:{query:{country}},cache:'no-store',signal:AbortSignal.timeout(5000)
  }).catch(()=>undefined))?.data:undefined
  return <><title>Country guide | LogicMaple</title><Guide key={chapter??''} country={country} initial={initial} chapter={chapter}/></>
}
