import 'server-only'
import { createDirectoryClient } from '../api/client'

export async function loadPublicProgramme(input:{id?:string; institution?:string; q?:string; after?:string}) {
  const origin=process.env.PROGRAMME_API_ORIGIN
  if (!origin) return undefined
  const api=createDirectoryClient(origin)
  const signal=AbortSignal.timeout(4500)
  try {
    const result=input.id
      ? await api.GET('/v1/admissions/programmes/{id}',{signal,cache:'no-store',params:{path:{id:input.id}}})
      : await api.GET('/v1/admissions/programmes',{signal,cache:'no-store',params:{query:{
        institution:input.institution,q:input.q,after:input.after,
      }}})
    return {data:result.data,status:result.response.status}
  } catch { return undefined }
}
