import {Builder} from '../../courses/builder'
import {notFound} from 'next/navigation'
export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params
  if(path.length>1||path.length&&path[0]!=='courses')notFound()
  return <Builder/>
}
