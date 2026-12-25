// Moves between pages of this app without reloading the document. Ordinary links and search forms are
// picked up here, so pages keep using plain <a> and <form> and still work before scripts load.
type Push = (path: string, replace: boolean) => void
let push: Push | undefined

export function connect(next: Push | undefined) { push = next }

export const navigated = 'lm:navigate'

/** The in-app path for an address, or null when the browser has to load it itself. */
function internal(address: string) {
  const url = new URL(address, location.href)
  const last = url.pathname.slice(url.pathname.lastIndexOf('/') + 1)
  if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/payments/') || last.includes('.')) return null
  return url.pathname + url.search + url.hash
}

// A page with unsaved work cancels beforeunload. Leave that decision to the browser's own prompt.
const mayLeave = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

export function move(address: string, replace = false) {
  const path = internal(address)
  if (!push || path === null || !mayLeave()) return false
  window.dispatchEvent(new Event(navigated))
  push(path, replace)
  return true
}

/** For code that sends the visitor to another page. */
export function go(address: string, replace = false) {
  if (!move(address, replace)) {
    if (replace) location.replace(address)
    else location.assign(address)
  }
}
