import {Private} from '../../tools/private'
import {Workspace} from './workspace'

export default async function Page({searchParams}:{searchParams:Promise<{programme?:string}>}){
  const {programme}=await searchParams
  return <Private><Workspace key={programme} programme={programme}/></Private>
}
