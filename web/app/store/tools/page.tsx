import { Catalogue } from './catalogue'

// Next reads this export from the page file.
// eslint-disable-next-line react-refresh/only-export-components
export const metadata = { description: 'Downloadable automation tools with demos, versions and one-time licences.' }

export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams
  const filters=Object.fromEntries(Object.entries(params).flatMap(([k,v])=>typeof v==='string' && v.trim()?[[k,v.trim()]]:[]))
  return <Catalogue key={JSON.stringify(filters)} filters={filters}/>
}
