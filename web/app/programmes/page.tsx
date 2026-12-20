import Programmes from '../admissions/public'
import { loadPublicProgramme } from '../admissions/server'

export default async function Page({searchParams}: {searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const query=await searchParams
  const value=(key:string)=>typeof query[key]==='string'?query[key]:undefined
  const filters={q:value('q'),institution:value('institution'),after:value('after')}
  return <Programmes key={JSON.stringify(query)} {...filters} initial={await loadPublicProgramme(filters)}/>
}
