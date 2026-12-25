'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { connect, move } from './go'

export function Navigation() {
  const router = useRouter()
  useEffect(() => {
    connect((path, replace) => replace ? router.replace(path) : router.push(path))
    function click(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') || (link.target && link.target !== '_self')) return
      const url = new URL(link.href)
      // A jump within the current page is the browser's own job.
      if (url.hash && url.pathname === location.pathname && url.search === location.search) return
      if (move(link.href)) event.preventDefault()
    }
    function submit(event: SubmitEvent) {
      const form = event.target
      if (event.defaultPrevented || !(form instanceof HTMLFormElement)) return
      const button = event.submitter
      const attribute = (name: string) => button?.getAttribute('form' + name) ?? form.getAttribute(name)
      if ((attribute('method') ?? 'get').toLowerCase() !== 'get' || (attribute('target') ?? '_self') !== '_self') return
      const url = new URL(attribute('action') ?? location.pathname, location.href)
      const query = new URLSearchParams()
      new FormData(form, button).forEach((value, key) => { if (typeof value === 'string') query.append(key, value) })
      url.search = query.toString()
      if (move(url.href)) event.preventDefault()
    }
    // Window listeners run after React's, so a component that handles the event itself wins.
    window.addEventListener('click', click)
    window.addEventListener('submit', submit)
    return () => {
      connect(undefined)
      window.removeEventListener('click', click)
      window.removeEventListener('submit', submit)
    }
  }, [router])
  return null
}
