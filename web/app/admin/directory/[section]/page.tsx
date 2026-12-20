import { notFound } from 'next/navigation'
import CatalogueAdmin from '../../../catalogue/admin'

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!['countries','institutions'].includes(section)) notFound()
  return <CatalogueAdmin key={section} countries={section === 'countries'} />
}
