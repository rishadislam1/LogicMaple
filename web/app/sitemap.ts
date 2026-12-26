import type { MetadataRoute } from 'next'
import { createDirectoryClient } from './api/client'
import { localize } from './discovery/paths'
import { kinds } from './services/copy'

export const dynamic = 'force-dynamic'
const fixed = ['/', '/about', '/contact', '/faq', '/help', '/policies/community', '/articles', '/tutorials', '/videos', '/courses',
  '/scholarships', '/countries', '/programmes', '/universities', '/store/tools', '/services', '/stories', '/demo/csv-cleanup']

// Only published records from public endpoints are listed. Nothing is cached, so a correction shows on the next request.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.PUBLIC_SITE_ORIGIN?.replace(/\/$/, '')
  if (!site) return []
  const entries: MetadataRoute.Sitemap = []
  const add = (path: string) => entries.push({
    url: site + encodeURI(path), alternates: { languages: { en: site + encodeURI(path), bn: site + encodeURI(localize(path, true)) } }
  })
  fixed.forEach(add)
  const origin = process.env.PROGRAMME_API_ORIGIN
  if (!origin) return entries
  const client = createDirectoryClient(origin)
  const options = () => ({ cache: 'no-store' as const, signal: AbortSignal.timeout(5000) })
  // A failed list is left out instead of failing the whole map.
  const optional = async (read: () => Promise<void>) => { try { await read() } catch { /* listed again on the next crawl */ } }
  await optional(async () => {
    for (let page = 0; page < 200; page++) {
      const { data } = await client.GET('/v1/articles', { ...options(), params: { query: { q: '', language: '', page } } })
      data?.items.forEach(a => entries.push({ url: site + encodeURI(`/articles/${a.language}/${a.slug}`), lastModified: a.release ?? undefined }))
      if (!data?.more) break
    }
  })
  await optional(async () => {
    const { data } = await client.GET('/v1/courses', options())
    data?.forEach(c => add('/courses/' + (c.includes.length ? 'bundle/' : '') + c.id))
  })
  await optional(async () => {
    for (let page = 0; page < 100; page++) {
      const { data } = await client.GET('/v1/admissions/scholarships', { ...options(), params: { query: { page } } })
      data?.items.forEach(a => add('/scholarships/' + a.id))
      if (!data?.items.length || entries.length >= Number(data.total)) break
    }
  })
  await optional(async () => {
    for (let page = 0; page < 100; page++) {
      const { data } = await client.GET('/v1/automation', { ...options(), params: { query: { page } } })
      data?.items.forEach(t => add('/store/tools/' + t.slug))
      if (!data?.more) break
    }
  })
  await optional(async () => {
    const { data } = await client.GET('/v1/studio/services', options())
    data?.services.filter(s => kinds.includes(s.kind)).forEach(s => add('/services/' + s.kind))
  })
  // Unreviewed destinations stay out until they are marked verified.
  await optional(async () => {
    let after: string | undefined
    for (let page = 0; page < 10; page++) {
      const { data } = await client.GET('/v1/catalogue/destinations', { ...options(), params: { query: { after } } })
      data?.items.filter(d => d.coverage === 'verified').forEach(d => add(`/countries/${d.code}/guide`))
      if (!data?.next) break
      after = data.next
    }
  })
  await optional(async () => {
    const { data } = await client.GET('/v1/videos', options())
    data?.videos.filter(v => v.visible && !v.broken).forEach(v => add('/videos/watch/' + v.id))
  })
  return entries.slice(0, 50000)
}
