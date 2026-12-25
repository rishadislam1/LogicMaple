import { useCopy } from '../assessments/copy'

export const kinds = ['website', 'web-app', 'automation']
export function useStudioCopy() {
  const t = useCopy()
  return {
    t,
    type: (kind: string) => kind === 'website' ? t('Website build', 'ওয়েবসাইট তৈরি') : kind === 'web-app' ? t('Web app', 'ওয়েব অ্যাপ') : t('Custom automation', 'কাস্টম অটোমেশন'),
    state: (value: string) => ({
      draft: t('Draft', 'খসড়া'), submitted: t('Sent', 'পাঠানো হয়েছে'), 'in-review': t('In review', 'পর্যালোচনায়'),
      'needs-info': t('We have a question', 'আমাদের একটি প্রশ্ন আছে'), declined: t('Declined', 'গৃহীত হয়নি'), withdrawn: t('Withdrawn', 'প্রত্যাহার')
    } as Record<string, string>)[value] ?? value,
    problem: (error: unknown) => (error as { title?: string } | undefined)?.title ?? t('Something went wrong. Try again.', 'আবার চেষ্টা করুন।')
  }
}
