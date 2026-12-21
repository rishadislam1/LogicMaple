import 'server-only'
import { createDirectoryClient } from '../api/client'
import { apiQuery, type SearchFields } from './model'

export async function loadSearch(fields: SearchFields, bn: boolean) {
  const origin = process.env.PROGRAMME_API_ORIGIN
  if (!origin) return undefined
  try {
    const { data, response } = await createDirectoryClient(origin).GET('/v1/search', {
      params: { query: apiQuery(fields, bn) }, signal: AbortSignal.timeout(5000), cache: 'no-store',
    })
    return { data, status: response.status }
  } catch { return { status: 503 } }
}

export async function loadHome(bn: boolean) {
  const origin = process.env.PROGRAMME_API_ORIGIN
  if (!origin) return undefined
  try {
    const { data, response } = await createDirectoryClient(origin).GET('/v1/search/home', {
      params: { query: { locale: bn ? 'bn' : 'en' } }, signal: AbortSignal.timeout(5000), cache: 'no-store',
    })
    return { data, status: response.status }
  } catch { return { status: 503 } }
}
