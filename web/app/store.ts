'use client'

import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { localize, stripLocale } from './discovery/paths'
import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react'
import { useDispatch, useSelector } from 'react-redux'
import { createDirectoryClient } from './api/client'
import type { components } from './api/schema'
import type { Preferences } from './preferences'
import { live, realtime, realtimeMiddleware } from './realtime'

type Country = components['schemas']['CountryView']
type RequestIssue = 'session' | 'denied' | 'busy' | 'offline' | 'unavailable'

export const directory = createApi({
  reducerPath: 'directory',
  baseQuery: fakeBaseQuery<RequestIssue>(),
  endpoints: build => ({
    countries: build.query<Country[], void>({
      async queryFn(_, { signal }) {
        const client = createDirectoryClient()
        const rows: Country[] = []
        let after: string | undefined
        try {
          // At most 26 × 26 codes. Only fetch the public directory on explicit search.
          for (let page = 0; page < 7; page++) {
            const { data, response } = await client.GET('/v1/countries', {
              params: { query: { after, limit: 100 } }, credentials: 'same-origin', signal,
            })
            if (response.status === 401) return { error: 'session' }
            if (response.status === 403) return { error: 'denied' }
            if (response.status === 429) return { error: 'busy' }
            if (!data || !Array.isArray(data.items) || data.items.length > 100 || !data.items.every(c =>
              c?.state === 'Published' && typeof c.english === 'string' && typeof c.bangla === 'string' && /^[A-Z]{2}$/.test(c.code)
            )) return { error: 'unavailable' }
            rows.push(...data.items)
            if (!data.next) return { data: rows }
            if (!/^[A-Z]{2}$/.test(data.next) || (after && data.next <= after)) break
            after = data.next
          }
          return { error: 'unavailable' }
        } catch {
          return { error: navigator.onLine ? 'unavailable' : 'offline' }
        }
      },
    }),
  }),
})

export const { useCountriesQuery } = directory
const settings = createSlice({
  name: 'settings',
  initialState: { language: 'en', currency: 'BDT', theme: 'light' } as Preferences,
  reducers: { update: (_, action: PayloadAction<Preferences>) => action.payload },
})

export function makeStore(preferences: Preferences) {
  return configureStore({
    reducer: { settings: settings.reducer, directory: directory.reducer, live: live.reducer, realtime: realtime.reducer },
    preloadedState: { settings: preferences },
    middleware: defaults => defaults().concat(directory.middleware, live.middleware, realtimeMiddleware),
  })
}

export const useSettings = () => useSelector((state: { settings: Preferences }) => state.settings)
export function usePreferences() {
  const dispatch = useDispatch()
  const current = useSettings()
  return (patch: Partial<Preferences>) => {
    const next = { ...current, ...patch }
    for (const [key, value] of Object.entries(patch)) {
      const secure = location.protocol === 'https:' ? '; Secure' : ''
      document.cookie = 'lm-' + key + '=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure
    }
    document.documentElement.lang = next.language
    document.documentElement.dataset.theme = next.theme
    if (patch.language) {
      const path = stripLocale(location.pathname)
      history.replaceState(history.state, '', localize(path, next.language === 'bn') + location.search + location.hash)
    }
    dispatch(settings.actions.update(next))
  }
}
