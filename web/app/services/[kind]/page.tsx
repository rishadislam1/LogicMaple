import { notFound } from 'next/navigation'
import { Services } from '../catalogue'
import { kinds } from '../copy'

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params
  if (!kinds.includes(kind)) notFound()
  return <Services kind={kind} />
}
