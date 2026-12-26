import {pick} from '../../discovery/locale'
import { AwardDetail } from '../public'

export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id} = await params
  return <><title>{await pick('Scholarship details','বৃত্তির বিবরণ')+' | LogicMaple'}</title><AwardDetail id={id}/></>
}
