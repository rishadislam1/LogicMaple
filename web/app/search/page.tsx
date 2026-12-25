import { cookies } from 'next/headers'
import { readSearch, searchUrl, type SearchParams } from './model'
import { loadSearch } from './server'
import { SearchWorkspace } from './workspace'
import { ToolSearch } from '../store/tools/catalogue'

export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const fields = readSearch(await searchParams)
  const bn = (await cookies()).get('lm-language')?.value === 'bn'
  return <><title>{bn ? 'অনুসন্ধান | LogicMaple' : 'Search | LogicMaple'}</title>
    <SearchWorkspace key={searchUrl(fields)} fields={fields} initial={await loadSearch(fields, bn)} initialBn={bn}/>
    <ToolSearch q={fields.q}/></>
}
