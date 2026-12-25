import { notFound } from 'next/navigation'
import Workspace from '../workspace'

export default async function Page({ params, searchParams }: {
  params: Promise<{ path?: string[] }>
  searchParams: Promise<{ country?: string | string[] }>
}) {
  const path = (await params).path ?? []
  const data = path[0] === 'data' ? { rights: 'sources', coverage: 'coverage', expansion: 'expansion', reconciliation: 'reconciliation', quality: 'quality' }[path[1]] : undefined
  const section = data ?? path[1] ?? 'dashboard'
  const operations = path[0] === 'operations' && section === 'jobs'
  if (path.length && (path.length !== 2 || !data && !operations && (path[0] !== 'access' ||
    !['users','roles','staff','invitations','sessions','permissions','history','audit','flags','settings'].includes(section)))) notFound()
  const country = ['reconciliation', 'sources'].includes(section) ? (await searchParams).country : undefined
  return <Workspace key={section + country} section={section} country={typeof country === 'string' && /^[A-Z]{2}$/.test(country) ? country : undefined} />
}
