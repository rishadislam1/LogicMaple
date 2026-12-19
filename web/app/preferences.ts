export const currencies = ['BDT', 'USD', 'EUR', 'GBP'] as const
export type Preferences = {
  language: 'en' | 'bn'
  currency: typeof currencies[number]
  theme: 'light' | 'dark'
}

export function readPreferences(get: (key: string) => string | undefined): Preferences {
  return {
    language: get('lm-language') === 'bn' ? 'bn' : 'en',
    currency: currencies.find(code => code === get('lm-currency')) ?? 'BDT',
    theme: get('lm-theme') === 'dark' ? 'dark' : 'light',
  }
}
