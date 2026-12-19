import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { readPreferences } from './preferences'
import { StoreProvider } from './provider'
import { Shell } from './shell'
import './globals.css'

export default async function Layout({ children }: { children: ReactNode }) {
  const jar = await cookies()
  const initial = readPreferences(key => jar.get(key)?.value)
  return <html lang={initial.language} data-theme={initial.theme}>
    <body><StoreProvider initial={initial}><Shell>{children}</Shell></StoreProvider></body>
  </html>
}
