import 'server-only'
import {cache} from 'react'
import {createDirectoryClient} from '../api/client'

const origin=process.env.PROGRAMME_API_ORIGIN
export async function index(q:string,language:string,page:number){
  if(!origin)return
  try{
    return (await createDirectoryClient(origin).GET('/v1/articles',{cache:'no-store',signal:AbortSignal.timeout(5000),
      params:{query:{q,language,page}}})).data
  }catch{return}
}
export const read=cache(async(language:string,slug:string)=>{
  if(!origin)return
  try{
    const result=await createDirectoryClient(origin).GET('/v1/articles/read/{language}/{slug}',{
      cache:'no-store',signal:AbortSignal.timeout(5000),params:{path:{language,slug}}})
    return result.response.status===404?null:result.data
  }catch{return}
})
