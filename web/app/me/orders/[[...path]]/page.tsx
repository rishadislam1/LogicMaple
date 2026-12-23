import {notFound} from 'next/navigation'
import {Orders} from '../../../cart/orders'
export default async function Page({params}:{params:Promise<{path?:string[]}>}){
  const {path=[]}=await params
  if(path.length>2||path[1]&&!['invoice','details','payment','refund'].includes(path[1]))notFound()
  return <Orders key={path[0]??'list'} id={path[0]}/>
}
