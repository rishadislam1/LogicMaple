'use client'

import { Provider } from 'react-redux'
import { useState, type ReactNode } from 'react'
import type { Preferences } from './preferences'
import { makeStore } from './store'

export function StoreProvider({ initial, children }: { initial: Preferences; children: ReactNode }) {
  const [store] = useState(() => makeStore(initial))
  return <Provider store={store}>{children}</Provider>
}
