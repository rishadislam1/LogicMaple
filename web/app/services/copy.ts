import { useCopy } from '../assessments/copy'

export const kinds = ['website', 'web-app', 'automation']
export function useStudioCopy() {
  const t = useCopy()
  return {
    t,
    type: (kind: string) => kind === 'website' ? t('Website build', 'ওয়েবসাইট তৈরি') : kind === 'web-app' ? t('Web app', 'ওয়েব অ্যাপ') : t('Custom automation', 'কাস্টম অটোমেশন'),
    state: (value: string) => ({
      draft: t('Draft', 'খসড়া'), submitted: t('Sent', 'পাঠানো হয়েছে'), 'in-review': t('In review', 'পর্যালোচনায়'),
      'needs-info': t('We have a question', 'আমাদের একটি প্রশ্ন আছে'), accepted: t('Quote accepted', 'কোটেশন গৃহীত'), declined: t('Declined', 'গৃহীত হয়নি'), withdrawn: t('Withdrawn', 'প্রত্যাহার')
    } as Record<string, string>)[value] ?? value,
    problem: (error: unknown) => (error as { title?: string } | undefined)?.title ?? t('Something went wrong. Try again.', 'আবার চেষ্টা করুন।')
  }
}

export const money = (currency: string, value: number | string) => currency + ' ' + Number(value).toFixed(2)

export function quoteState(value: string, t: (en: string, bn: string) => string) {
  return ({
    draft: t('Draft', 'খসড়া'), sent: t('Awaiting your decision', 'সিদ্ধান্তের অপেক্ষায়'), accepted: t('Accepted', 'গৃহীত'),
    declined: t('Declined', 'প্রত্যাখ্যাত'), superseded: t('Replaced by a newer version', 'নতুন সংস্করণে প্রতিস্থাপিত'), expired: t('Expired', 'মেয়াদোত্তীর্ণ')
  } as Record<string, string>)[value] ?? value
}
