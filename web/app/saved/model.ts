import type { components } from '../api/schema'
import { api } from '../eligibility/client'
import { pickName } from '../catalogue/names'

export type Schema = components['schemas']
export type Target = Schema['SavedTarget']
export type List = Schema['Shortlist']
export type T = (en:string,bn:string) => string
export const key = (item:Target) => item.kind + '/' + item.key
export const empty: List = { choices:[], folders:[], searches:[] }
const storage = 'logicmaple.favourites.1'

export function local(): Target[] {
  const entries = JSON.parse(localStorage.getItem(storage) ?? '[]')
  if (!Array.isArray(entries) || entries.length > 60 || !entries.every(t => t && typeof t.key === 'string' &&
    (t.kind === 'countries' ? /^[A-Z]{2}$/.test(t.key) : ['universities','programmes','scholarships'].includes(t.kind) &&
      /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(t.key)))) throw Error('storage')
  return entries.map(({kind,key}) => ({kind,key}))
}

export function store(entries:Target[]) {
  if (entries.length > 60) throw Error('limit')
  localStorage.setItem(storage, JSON.stringify(entries))
}

export type Detail = { title:string; award?:Schema['AwardDetails']; country?:Schema['DestinationView']; institution?:Schema['InstitutionView']
  programme?:Schema['ProgrammeView']; awards?:Schema['ProgrammeEvidence'][]; code?:string; failed?:boolean }

export async function detail(item:Target, lang:string, signal:AbortSignal, labelOnly=false): Promise<Detail> {
  const id = item.key
  const destination = async (code:string) => (await api.GET('/v1/catalogue/destinations/{code}', {signal,params:{path:{code}}})).data
  if (item.kind === 'countries') {
    const country = await destination(id)
    if (!country) throw Error()
    return {title:country.facts ? pickName(country.facts.names,lang) || country.name : country.name, country, code:id}
  }
  const params = {path:{id}}
  if (item.kind === 'scholarships') {
    const { data } = await api.GET('/v1/admissions/scholarships/{id}', {params,signal})
    if (!data) throw Error()
    return { title:data.details.title, award:data.details }
  }
  if (item.kind === 'universities') {
    const { data } = await api.GET('/v1/catalogue/institutions/{id}', {params,signal})
    if (!data) throw Error()
    return { title:pickName(data.facts.names,lang), institution:data, code:data.destinationCode,
      country:labelOnly ? undefined : await destination(data.destinationCode) }
  }
  const {data} = await api.GET('/v1/admissions/programmes/{id}', {params,signal})
  if (!data) throw Error()
  const code = data.programme.institution?.destination
  if (labelOnly) return {title:data.programme.title}
  const evidence = await api.GET('/v1/admissions/programmes/{id}/evidence',
    {signal,params:{...params,query:{revision:Number(data.programme.revision)}}})
  return {title:data.programme.title,programme:data,code,country:code ? await destination(code) : undefined,
    awards:evidence.data?.filter(r => r.category === 'scholarships' && r.field === 'title')}
}
