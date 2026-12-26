import {notFound,permanentRedirect} from 'next/navigation'
import {read} from '../../server'
import {href} from '../../model'
import {Reader} from '../../public'
import {JsonLd} from '../../../discovery/json-ld'

type Props={params:Promise<{language:string;slug:string}>}
export default async function Page({params}:Props){
  const {language,slug}=await params
  const result=await read(language,slug)
  if(result===null)notFound()
  if(result&&result.edition.content.slug!==slug)permanentRedirect(href(result.edition.content))
  const article=result?.edition.content
  return <>{article&&<JsonLd data={{'@context':'https://schema.org','@type':'Article',headline:article.title,description:article.summary,
    inLanguage:article.language,datePublished:result.edition.release??undefined,author:{'@type':'Person',name:article.author.name},
    publisher:{'@type':'Organization',name:'LogicMaple'}}}/>}<Reader key={language+'/'+slug} language={language} slug={slug} initial={result}/></>
}
