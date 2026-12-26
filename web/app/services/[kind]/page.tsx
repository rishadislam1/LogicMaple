import { notFound } from 'next/navigation'
import { Services } from '../catalogue'
import { kinds } from '../copy'

// Next reads this export from the page file.
// eslint-disable-next-line react-refresh/only-export-components
export const metadata = { description: 'Custom websites, web applications and integrations, quoted and delivered in milestones.' }

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  if (!kinds.includes(kind)) notFound()
  return <Services kind={kind} />
}
