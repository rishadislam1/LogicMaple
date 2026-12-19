import { createDirectoryClient } from '../api/client'

export const api = createDirectoryClient()

export async function ticket(id:string, variant:string) {
  const {data} = await api.GET('/v1/media/{id}/link', {params:{path:{id}, query:{variant}}, cache:'no-store'})
  if (!data) throw Error()
  return data.url.split('#')[1]
}

export async function retrieve(token:string) {
  const response = await fetch('/api/v1/media/content', {headers:{'X-Media-Link': token},cache:'no-store'})
  if (!response.ok) throw Error()
  return response
}

export async function download(token:string) {
  const response = await retrieve(token)
  const disposition = response.headers.get('content-disposition') ?? ''
  const filename = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const link = document.createElement('a')
  link.download = filename ? decodeURIComponent(filename) : 'download'
  link.href = URL.createObjectURL(await response.blob())
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href), 30000)
}
