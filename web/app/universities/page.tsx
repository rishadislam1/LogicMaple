import Catalogue from '../catalogue/public'
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams
  const option = (key: string) => typeof query[key] === 'string' ? query[key] : undefined
  return <Catalogue key={JSON.stringify(query)} kind="universities" q={option('q')} destination={option('destination')} after={option('after')} />
}
