import { notFound } from 'next/navigation'
import Workspace from '../workspace'

export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path ?? []
  const section = path[1] ?? 'dashboard'
  const operations = path[0] === 'operations' && section === 'jobs'
  if (path.length && (path.length !== 2 || !operations && (path[0] !== 'access' ||
    !['users','roles','staff','invitations','sessions','permissions','history','audit','flags','settings'].includes(section)))) notFound()
  return <Workspace section={section} />
}
