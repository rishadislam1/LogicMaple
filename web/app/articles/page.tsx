import {index} from './server'
import {Library} from './public'

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
  const params=await searchParams
  const q=typeof params.q==='string'?params.q:''
  const language=params.language==='bn'||params.language==='en'?params.language:''
  const page=Math.max(0,Math.floor(Number(params.page)||0))
  return <><title>Free articles | LogicMaple</title><link rel="alternate" type="application/rss+xml" href="/articles/rss.xml"/>
    <Library key={JSON.stringify([q,language,page])} q={q} language={language} page={page} initial={await index(q,language,page)}/></>
}
