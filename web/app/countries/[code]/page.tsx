import Catalogue from '../../catalogue/public'
export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return <Catalogue key={code} kind="countries" id={code} />
}
