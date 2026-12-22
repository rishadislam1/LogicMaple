import {OwnedPlayer} from '../player'

export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params
  return <><title>Video player | LogicMaple</title><OwnedPlayer key={id} id={id}/></>
}
