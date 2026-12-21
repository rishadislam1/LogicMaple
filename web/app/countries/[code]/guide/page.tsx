import { Guide } from '../../../tools/costs/guide'

export default async function Page({params}:{params:Promise<{code:string}>}){
  const {code}=await params
  return <><title>Country guide | LogicMaple</title><Guide country={code.toUpperCase()}/></>
}
