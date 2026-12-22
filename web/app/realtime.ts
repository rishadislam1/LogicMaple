'use client'

import {forgetReading} from './me/reading/session'
import { createSlice, type Middleware, type PayloadAction } from '@reduxjs/toolkit'
import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react'
import type { HubConnection } from '@microsoft/signalr'
import { useSelector } from 'react-redux'
import { createDirectoryClient } from './api/client'
import type { components } from './api/schema'

type Issue = 'session' | 'denied' | 'busy' | 'unavailable'
type Wire<T> = { [K in keyof T]: T[K] extends number | string ? (number extends T[K] ? number : T[K]) : T[K] }
export type Notice = Wire<components['schemas']['NoticeView']>
export type NoticePage = { items: Notice[]; latest: number; unread: number }
export type JobRow = Wire<components['schemas']['JobRow']>
export type JobSnapshot = { version: string; pending: number; running: number; completed: number; failed: number; recent: JobRow[] }
export type Hub = 'notifications' | 'jobs'
export type LinkState = 'idle' | 'connecting' | 'online' | 'reconnecting' | 'offline' | 'ended'
export type Session = 'unknown' | 'visitor' | 'member'

const client = createDirectoryClient()
export const signedInHint = 'lm-signed-in'
const issue = (status: number): Issue =>
  status === 401 ? 'session' : status === 403 ? 'denied' : status === 429 ? 'busy' : 'unavailable'

async function csrf() {
  const { data } = await client.GET('/v1/auth/csrf', { credentials: 'same-origin' })
  if (!data) throw Error('csrf')
  return { 'X-CSRF': data.token }
}

export const live = createApi({
  reducerPath: 'live',
  baseQuery: fakeBaseQuery<Issue>(),
  tagTypes: ['Notice', 'Jobs'],
  endpoints: build => ({
    notices: build.query<NoticePage, void>({
      async queryFn(_, { signal }) {
        try {
          const { data, response } = await client.GET('/v1/notifications', {
            params: { query: { limit: 20 } }, credentials: 'same-origin', signal,
          })
          if (!data || !Array.isArray(data.items)) return { error: issue(response.status) }
          return { data: {
            latest: Number(data.latest), unread: Number(data.unread),
            items: data.items.map(n => ({ ...n, seq: Number(n.seq) })),
          } }
        } catch { return { error: 'unavailable' } }
      },
      providesTags: ['Notice'],
    }),
    markRead: build.mutation<null, string>({
      async queryFn(id) {
        try {
          const headers = await csrf()
          const { response } = id === 'all'
            ? await client.POST('/v1/notifications/read-all', { headers, credentials: 'same-origin' })
            : await client.POST('/v1/notifications/{id}/read', { headers, params: { path: { id } }, credentials: 'same-origin' })
          return response.ok ? { data: null } : { error: issue(response.status) }
        } catch { return { error: 'unavailable' } }
      },
      invalidatesTags: ['Notice'],
    }),
    jobs: build.query<JobSnapshot, void>({
      async queryFn(_, { signal }) {
        try {
          const { data, response } = await client.GET('/v1/realtime/jobs', { credentials: 'same-origin', signal })
          if (!data || !Array.isArray(data.recent)) return { error: issue(response.status) }
          return { data: {
            version: data.version, pending: Number(data.pending), running: Number(data.running),
            completed: Number(data.completed), failed: Number(data.failed),
            recent: data.recent.map(row => ({ ...row, attempts: Number(row.attempts), replays: Number(row.replays) })),
          } }
        } catch { return { error: 'unavailable' } }
      },
      providesTags: ['Jobs'],
    }),
    replay: build.mutation<null, string>({
      async queryFn(key) {
        try {
          const { response } = await client.POST('/v1/realtime/jobs/replay', {
            headers: await csrf(), body: { key }, credentials: 'same-origin',
          })
          return response.ok ? { data: null } : { error: issue(response.status) }
        } catch { return { error: 'unavailable' } }
      },
      invalidatesTags: ['Jobs'],
    }),
  }),
})

export const { useNoticesQuery, useMarkReadMutation, useJobsQuery, useReplayMutation } = live

type State = { session: Session; links: Record<Hub, LinkState>; seen: number; version: string; ignored: number }
const initialState: State = {
  session: 'unknown', links: { notifications: 'idle', jobs: 'idle' }, seen: 0, version: '', ignored: 0,
}

export const realtime = createSlice({
  name: 'realtime',
  initialState,
  reducers: {
    start: () => {},
    stop: state => { state.links = { notifications: 'idle', jobs: 'idle' } },
    watchJobs: () => {},
    unwatchJobs: () => {},
    session: (state, action: PayloadAction<Session>) => { state.session = action.payload },
    link: (state, action: PayloadAction<{ hub: Hub; state: LinkState }>) => {
      state.links[action.payload.hub] = action.payload.state
    },
    seen: (state, action: PayloadAction<number>) => { state.seen = Math.max(state.seen, action.payload) },
    version: (state, action: PayloadAction<string>) => { state.version = action.payload },
    ignored: state => { state.ignored++ },
  },
  extraReducers: builder => {
    builder.addMatcher(live.endpoints.notices.matchFulfilled, (state, action) => {
      state.seen = Math.max(state.seen, action.payload.latest)
      state.session = 'member'
    })
    builder.addMatcher(live.endpoints.notices.matchRejected, (state, action) => {
      if (action.payload === 'session') state.session = 'visitor'
    })
    builder.addMatcher(live.endpoints.jobs.matchFulfilled, (state, action) => { state.version = action.payload.version })
  },
})

export function linkText(state: LinkState, bn: boolean) {
  const text: Record<LinkState, [string, string]> = {
    idle: ['Live updates paused', 'লাইভ আপডেট বন্ধ'],
    connecting: ['Connecting live updates…', 'লাইভ আপডেট যুক্ত হচ্ছে…'],
    online: ['Live updates on', 'লাইভ আপডেট চালু'],
    reconnecting: ['Reconnecting… recent changes will reload.', 'আবার যুক্ত হচ্ছে… সাম্প্রতিক পরিবর্তন আবার লোড হবে।'],
    offline: ['Offline. We’ll refresh when the connection returns.', 'সংযোগ নেই। সংযোগ ফিরলে আবার লোড হবে।'],
    ended: ['Session ended. Sign in again for live updates.', 'সেশন শেষ। লাইভ আপডেটের জন্য আবার সাইন ইন করুন।'],
  }
  return text[state][bn ? 1 : 0]
}

export const useRealtime = () => useSelector((state: { realtime: State }) => state.realtime)

const hasHint = () => document.cookie.split('; ').includes(signedInHint + '=1')
const clearHint = () => { document.cookie = signedInHint + '=; Max-Age=0; Path=/' }
const delays = [5000, 15000, 30000, 60000]

// One connection per hub per browser store. Messages only trigger authorized refetches.
export const realtimeMiddleware: Middleware = store => {
  const hubs = new Map<Hub, HubConnection>()
  const opening = new Set<Hub>()
  const timers = new Map<Hub, ReturnType<typeof setTimeout>>()
  const attempts = new Map<Hub, number>()
  const wanted = new Set<Hub>()
  const state = () => (store.getState() as { realtime: State }).realtime
  const set = (hub: Hub, value: LinkState) => store.dispatch(realtime.actions.link({ hub, state: value }))
  const refresh = (hub: Hub) => store.dispatch(live.util.invalidateTags([hub === 'jobs' ? 'Jobs' : 'Notice']))
  const visible = () => { if (document.visibilityState === 'visible') for (const hub of wanted) refresh(hub) }

  function schedule(hub: Hub) {
    if (!wanted.has(hub) || timers.has(hub)) return
    const attempt = attempts.get(hub) ?? 0
    attempts.set(hub, attempt + 1)
    timers.set(hub, setTimeout(() => {
      timers.delete(hub)
      refresh(hub)
      void open(hub)
    }, delays[Math.min(attempt, delays.length - 1)]))
  }

  async function open(hub: Hub) {
    if (!wanted.has(hub) || hubs.has(hub) || opening.has(hub)) return
    opening.add(hub)
    set(hub, 'connecting')
    try {
      const signalr = await import('@microsoft/signalr')
      const connection = new signalr.HubConnectionBuilder()
        .withUrl('/hubs/' + hub, {
          transport: signalr.HttpTransportType.WebSockets | signalr.HttpTransportType.LongPolling,
          withCredentials: true,
        })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .configureLogging(signalr.LogLevel.None)
        .build()
      connection.keepAliveIntervalInMilliseconds = 15000
      connection.serverTimeoutInMilliseconds = 35000
      connection.on('Notice', (signal: { v?: number; seq?: number | string }) => {
        const seq = Number(signal?.seq)
        if (signal?.v !== 1 || !Number.isSafeInteger(seq) || seq <= state().seen) {
          store.dispatch(realtime.actions.ignored())
          return
        }
        store.dispatch(realtime.actions.seen(seq))
        refresh('notifications')
      })
      connection.on('Jobs', (signal: { v?: number; version?: string }) => {
        if (signal?.v !== 1 || typeof signal.version !== 'string' || signal.version === state().version) {
          store.dispatch(realtime.actions.ignored())
          return
        }
        store.dispatch(realtime.actions.version(signal.version))
        refresh('jobs')
      })
      connection.on('Revoked', () => {
        wanted.delete(hub)
        hubs.delete(hub)
        set(hub, 'ended')
        void connection.stop()
        refresh(hub)
      })
      connection.onreconnecting(() => set(hub, 'reconnecting'))
      connection.onreconnected(() => { set(hub, 'online'); refresh(hub) })
      connection.onclose(() => {
        if (hubs.get(hub) !== connection) return
        hubs.delete(hub)
        set(hub, 'offline')
        schedule(hub)
      })
      hubs.set(hub, connection)
      await connection.start()
      if (!wanted.has(hub)) { hubs.delete(hub); await connection.stop(); return }
      attempts.set(hub, 0)
      set(hub, 'online')
      refresh(hub)
    } catch {
      hubs.delete(hub)
      if (wanted.has(hub)) { set(hub, 'offline'); schedule(hub) }
    } finally {
      opening.delete(hub)
    }
  }

  function close(hub: Hub) {
    wanted.delete(hub)
    clearTimeout(timers.get(hub))
    timers.delete(hub)
    attempts.delete(hub)
    const connection = hubs.get(hub)
    hubs.delete(hub)
    void connection?.stop()
    set(hub, 'idle')
  }

  return next => action => {
    const result = next(action)
    if (realtime.actions.start.match(action)) {
      if (!hasHint()) { store.dispatch(realtime.actions.session('visitor')); return result }
      store.dispatch(realtime.actions.session('member'))
      wanted.add('notifications')
      document.addEventListener('visibilitychange', visible)
      void open('notifications')
    } else if (realtime.actions.stop.match(action)) {
      for (const hub of [...wanted, ...hubs.keys()]) close(hub)
      document.removeEventListener('visibilitychange', visible)
    } else if (realtime.actions.watchJobs.match(action)) {
      wanted.add('jobs')
      void open('jobs')
    } else if (realtime.actions.unwatchJobs.match(action)) {
      close('jobs')
    } else if (live.endpoints.notices.matchRejected(action) && action.payload === 'session') {
      clearHint()
      forgetReading()
      for (const hub of [...wanted]) close(hub)
    }
    return result
  }
}
