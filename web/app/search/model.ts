import type { components, paths } from '../api/schema'

type Schema = components['schemas']
export type SearchResult = Schema['SearchResult']
export type SearchResults = Schema['SearchPage']
export type SearchHome = Schema['SearchHome']
export type Initial<T> = { data?: T; status: number }
export type SearchParams = Record<string, string | string[] | undefined>
export type SearchQuery = NonNullable<paths['/v1/search']['get']['parameters']['query']>
export const searchKeys = ['q', 'kind', 'degree', 'field', 'country', 'city', 'intake', 'maxCost', 'currency', 'basis',
  'cgpa', 'scale', 'language', 'applicant', 'moi', 'publicOnly', 'funding', 'openNow', 'closesBy', 'sort', 'after'] as const
export type SearchFields = Partial<Record<typeof searchKeys[number], string>>

export function readSearch(params: SearchParams): SearchFields {
  return Object.fromEntries(searchKeys.flatMap(key => {
    const value = params[key]
    return typeof value === 'string' && value.trim() ? [[key, value.trim()]] : []
  }))
}

export function searchUrl(fields: SearchFields) {
  const query = new URLSearchParams()
  for (const key of searchKeys) if (fields[key]) query.set(key, fields[key])
  return '/search' + (query.size ? '?' + query : '')
}

export function apiQuery(fields: SearchFields, bn: boolean): SearchQuery {
  // The API validates raw URL values, including shared links edited outside the form.
  return { ...fields, locale: bn ? 'bn' : 'en' } as SearchQuery
}

export const names: Record<string, [string, string]> = {
  programmes: ['University programmes', 'বিশ্ববিদ্যালয়ের প্রোগ্রাম'],
  universities: ['Universities', 'বিশ্ববিদ্যালয়'], countries: ['Country guides', 'দেশের নির্দেশিকা'],
  scholarships: ['Scholarships', 'বৃত্তি'],
}
