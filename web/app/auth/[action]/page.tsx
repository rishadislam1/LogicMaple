import { notFound } from 'next/navigation'
import Account from '../../account'

export default async function Page({ params }: { params: Promise<{ action: string }> }) {
  const { action } = await params
  if (!['register','sign-in','recover','reset','verify','mfa','recovery','expired','resend'].includes(action)) notFound()
  return <Account action={action} />
}
