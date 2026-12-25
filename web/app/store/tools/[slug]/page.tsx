import { Product } from '../catalogue'

export default async function Page({params}:{params:Promise<{slug:string}>}){
  return <Product slug={(await params).slug}/>
}
