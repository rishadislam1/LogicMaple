import createClient from 'openapi-fetch'
import type { paths } from './schema'

// Browser calls go through the same-origin proxy. SSR callers supply a request-specific base URL.
export function createDirectoryClient(baseUrl = '/api') {
  return createClient<paths>({ baseUrl })
}
