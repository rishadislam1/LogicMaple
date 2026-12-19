'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { CheckCircle, ChevronRight, Search, X } from 'lucide-react'
import { useSettings } from './store'

export function Breadcrumbs({ current }: { current: string }) {
  const bn = useSettings().language === 'bn'
  return <nav className="crumb" aria-label={bn ? 'অবস্থান' : 'Breadcrumb'}>
    <a href="/">{bn ? 'হোম' : 'Home'}</a><ChevronRight size={16} aria-hidden />
    <span aria-current="page">{current}</span>
  </nav>
}

export function Panel({ title, close, drawer, children }: {
  title: string; close: () => void; drawer?: boolean; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const bn = useSettings().language === 'bn'
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="panel-title" className={drawer ? 'drawer' : ''}
    onCancel={close} onClick={event => { if (event.target === ref.current) close() }}>
    <div className="panel">
      <div className="panelTitle"><h2 id="panel-title">{title}</h2>
        <button className="icon" aria-label={bn ? 'বন্ধ করুন' : 'Close'} onClick={close}><X /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function SearchField({ label, value, onChange, submit, error }: {
  label: string; value: string; onChange: (value: string) => void; submit?: () => void; error?: string
}) {
  const bn = useSettings().language === 'bn'
  return <form role="search" aria-label={label} onSubmit={event => { event.preventDefault(); submit?.() }}>
    <div className="searchField">
      <Search aria-hidden size={20} />
      <input aria-label={label} type="search" placeholder={label} value={value} maxLength={90}
        onChange={event => onChange(event.target.value)} aria-invalid={!!error}
        aria-describedby={error ? 'field-error' : undefined} />
      {submit && <button className="action" type="submit">{bn ? 'খুঁজুন' : 'Search'}</button>}
    </div>
    {error && <p id="field-error" role="alert">{error}</p>}
  </form>
}

export function Toast({ message, dismiss }: { message: string; dismiss: () => void }) {
  const bn = useSettings().language === 'bn'
  useEffect(() => {
    const id = setTimeout(dismiss, 3500)
    return () => clearTimeout(id)
  }, [message, dismiss])
  return <div className="toast" role="status"><CheckCircle size={18} aria-hidden />{message}
    <button className="icon" onClick={dismiss} aria-label={bn ? 'বন্ধ করুন' : 'Dismiss'}><X size={18} /></button>
  </div>
}
