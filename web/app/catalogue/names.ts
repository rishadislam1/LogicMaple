import type { components } from '../api/schema'
export function pickName(names: components['schemas']['LocalizedName'][], language: string) {
  return names.find(name => name.language === language)?.name ?? names.find(name => name.language === 'en')?.name ?? names[0]?.name ?? ''
}
