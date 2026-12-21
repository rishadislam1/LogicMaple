import { createDirectoryClient } from '../api/client'

export const api = createDirectoryClient()
export const route = (key:string) => key === 'dashboard' ? '/admin' : key === 'jobs' ? '/admin/operations/jobs'
  : key === 'sources' ? '/admin/data/rights' : key === 'coverage' ? '/admin/data/coverage'
    : key === 'expansion' ? '/admin/data/expansion'
    : key === 'reconciliation' ? '/admin/data/reconciliation' : key === 'quality' ? '/admin/data/quality'
    : key === 'directory' ? '/admin/directory/countries'
      : key === 'admissions' ? '/admin/admissions/programmes' : '/admin/access/' + key

export async function change(action:string, id:string, value = '') {
  const { data } = await api.GET('/v1/auth/csrf')
  if (!data) throw Error()
  const { response } = await api.POST('/v1/auth/admin/change', {
    headers: { 'X-CSRF': data.token }, body: { action, id, value }
  })
  return response.status
}
