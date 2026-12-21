import { cookies } from 'next/headers'
import { EditorialHome } from './search/editorial-home'
import { loadHome } from './search/server'

export default async function Home() {
  const bn = (await cookies()).get('lm-language')?.value === 'bn'
  return <><title>LogicMaple | Intelligent and sustainable growth</title>
    <EditorialHome initial={await loadHome(bn)} initialBn={bn}/></>
}
