import {pick} from '../discovery/locale'
import { Calendar } from './calendar'

export default async function Page(){
  return <><title>{await pick('Deadlines','শেষ তারিখ')+' | LogicMaple'}</title><Calendar/></>
}
