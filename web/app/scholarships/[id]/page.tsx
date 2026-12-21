import { AwardDetail } from '../public'

export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id} = await params
  return <><title>Scholarship details | LogicMaple</title><AwardDetail id={id}/></>
}
