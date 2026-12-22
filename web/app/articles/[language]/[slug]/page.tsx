import {notFound,permanentRedirect} from 'next/navigation'
import {read} from '../../server'
import {href} from '../../model'
import {Reader} from '../../public'

type Props={params:Promise<{language:string;slug:string}>}
export default async function Page({params}:Props){
  const {language,slug}=await params
  const result=await read(language,slug)
  if(result===null)notFound()
  if(result&&result.edition.content.slug!==slug)permanentRedirect(href(result.edition.content))
  return <Reader key={language+'/'+slug} language={language} slug={slug} initial={result}/>
}
