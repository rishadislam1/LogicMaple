import { cookies } from 'next/headers'
import { JsonLd } from './discovery/json-ld'
import { EditorialHome } from './search/editorial-home'
import { loadHome } from './search/server'

export default async function Home() {
  const bn = (await cookies()).get('lm-language')?.value === 'bn'
  const site = process.env.PUBLIC_SITE_ORIGIN?.replace(/\/$/, '')
  return <>{site && <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Organization', name: 'LogicMaple',
    slogan: 'Intelligent and sustainable growth', url: site }} />}<title>LogicMaple | Intelligent and sustainable growth</title>
    <EditorialHome initial={await loadHome(bn)} initialBn={bn}/></>
}
