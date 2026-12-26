import { cookies } from 'next/headers'

export async function pick(english: string, bangla: string) {
  return (await cookies()).get('lm-language')?.value === 'bn' ? bangla : english
}
