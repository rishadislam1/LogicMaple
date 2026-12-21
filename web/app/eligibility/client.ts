import { createDirectoryClient } from '../api/client'

export const api = createDirectoryClient()

export async function eligibilityHeaders() {
  const { data } = await api.GET('/v1/auth/csrf')
  if (!data) throw Error('csrf')
  return { 'X-CSRF': data.token }
}
