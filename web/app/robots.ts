import type { MetadataRoute } from 'next'
import { privatePaths } from './discovery/paths'

export const dynamic = 'force-dynamic'
export default function robots(): MetadataRoute.Robots {
  const site = process.env.PUBLIC_SITE_ORIGIN?.replace(/\/$/, '')
  // Without a configured public address this is not a public deployment, so nothing is offered for indexing.
  if (!site) return { rules: { userAgent: '*', disallow: '/' } }
  return { rules: { userAgent: '*', allow: '/', disallow: [...privatePaths, '/api/'] }, sitemap: site + '/sitemap.xml' }
}
