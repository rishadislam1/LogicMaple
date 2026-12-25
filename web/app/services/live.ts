'use client'
import { useEffect, useRef, useState } from 'react'

/** Watches one project. A signal carries no content: the page reloads through its own authorised request. */
export function useProjectSignals(project: string, reload: () => void) {
  const [online, setOnline] = useState(false)
  const latest = useRef(reload)
  useEffect(() => { latest.current = reload })
  useEffect(() => {
    if (!project) return
    let stopped = false
    let stop = () => {}
    void (async () => {
      const signalr = await import('@microsoft/signalr')
      const connection = new signalr.HubConnectionBuilder().withUrl('/hubs/projects', { withCredentials: true })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000]).configureLogging(signalr.LogLevel.None).build()
      stop = () => void connection.stop()
      const join = async () => {
        const allowed = await connection.invoke<boolean>('Join', project)
        setOnline(allowed)
        // Anything missed while away is in the stored history.
        latest.current()
      }
      connection.on('Project', () => latest.current())
      connection.onreconnecting(() => setOnline(false))
      connection.onreconnected(() => void join().catch(() => setOnline(false)))
      connection.onclose(() => setOnline(false))
      await connection.start()
      if (stopped) stop()
      else await join()
    })().catch(() => setOnline(false))
    return () => { stopped = true; stop() }
  }, [project])
  return online
}
