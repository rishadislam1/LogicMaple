import {notFound} from 'next/navigation'
import {Learning} from '../learning'

export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params
  if(path.length>2||path.some(s=>!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(s)))notFound()
  return <><title>My courses | LogicMaple</title><meta name="robots" content="noindex,nofollow"/><Learning key={path.join('/')} id={path[0]} lesson={path[1]}/></>
}
