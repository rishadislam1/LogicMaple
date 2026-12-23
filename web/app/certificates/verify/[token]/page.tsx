import {Verify} from '../../../assessments/award'
import '../../../courses/academy.css'

export default async function Page({params}:{params:Promise<{token:string}>}){
  const {token}=await params
  return <><title>Verify completion | LogicMaple</title><meta name="robots" content="noindex,nofollow"/><meta name="referrer" content="no-referrer"/><Verify token={token}/></>
}
