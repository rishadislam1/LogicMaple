import {pick} from '../discovery/locale'
import { Scholarships } from './public'

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; provider?:string; page?:string }> }) {
  const {q,provider,page} = await searchParams
  return <><title>{await pick('Scholarships','বৃত্তি')+' | LogicMaple'}</title><Scholarships key={JSON.stringify([q,provider,page])} query={typeof q==='string'?q:''}
    provider={typeof provider==='string'?provider:''} page={Number(page)||0}/></>
}
