import { NextResponse, type NextRequest } from 'next/server'
import { isPrivate, localize, stripLocale } from './app/discovery/paths'

// /bn/... shows the same entity in Bangla. English is unprefixed.
export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone()
  const prefix = /^\/(bn|en)(?=\/|$)/.exec(url.pathname)?.[1]
  const path = stripLocale(url.pathname)
  url.pathname = path
  if (prefix === 'en' || prefix === 'bn' && isPrivate(path)) {
    const moved = NextResponse.redirect(url, 308)
    if (prefix === 'en') moved.cookies.set('lm-language', 'en', { path: '/', maxAge: 31536000, sameSite: 'lax' })
    return moved
  }
  if (prefix) request.cookies.set('lm-language', 'bn')
  const response = prefix ? NextResponse.rewrite(url, { request: { headers: request.headers } }) : NextResponse.next()
  if (prefix) response.cookies.set('lm-language', 'bn', { path: '/', maxAge: 31536000, sameSite: 'lax' })
  // Private screens, internal search and filtered listings are not for search engines.
  if (isPrivate(path)) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  else if (path === '/search' || url.search) response.headers.set('X-Robots-Tag', 'noindex, follow')
  // Articles are separate editions per language and name their own canonical address.
  else if (!path.startsWith('/articles/')) {
    const site = process.env.PUBLIC_SITE_ORIGIN?.replace(/\/$/, '') || url.origin
    const at = (bangla: boolean) => `<${site}${encodeURI(decodeURI(localize(path, bangla)))}>`
    response.headers.set('Link', [`${at(!!prefix)}; rel="canonical"`, `${at(false)}; rel="alternate"; hreflang="en"`,
      `${at(true)}; rel="alternate"; hreflang="bn"`, `${at(false)}; rel="alternate"; hreflang="x-default"`].join(', '))
  }
  return response
}

export const config = { matcher: ['/((?!api/|hubs/|_next/|grade-ocr/|.*\\.[a-zA-Z0-9]+$).*)'] }
