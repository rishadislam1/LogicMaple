import Catalogue from '../../catalogue/public'
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <Catalogue key={id} kind="universities" id={id} />
}
