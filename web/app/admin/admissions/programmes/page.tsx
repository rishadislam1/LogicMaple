import ProgrammeAdmin from '../../../admissions/admin'
export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams
  return <ProgrammeAdmin key={String(id)} reportedId={typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined} />
}
