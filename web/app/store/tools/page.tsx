import { Catalogue } from './catalogue'

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams
  const filters=Object.fromEntries(Object.entries(params).flatMap(([k,v])=>typeof v==='string' && v.trim()?[[k,v.trim()]]:[]))
  return <Catalogue key={JSON.stringify(filters)} filters={filters}/>
}
