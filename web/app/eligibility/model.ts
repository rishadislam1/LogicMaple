import type { components } from '../api/schema'

type Schema = components['schemas']
export type Applicant = Schema['ApplicantDetails']
export type Draft = Schema['AssessmentDraft']
export type Match = Schema['EligibilityMatch']
export type Page = Schema['EligibilityPage']
export type Programme = Schema['ProgrammeView']
export type Profile = Schema['EligibilityProfileView']
export type Translate = (en: string, local: string) => string

export const scoreTypes = [
  ['ielts', 'IELTS'], ['toefl', 'TOEFL iBT'], ['pte', 'PTE Academic'], ['duolingo', 'Duolingo'], ['gre', 'GRE'],
] as const

export function readApplicant(form: HTMLFormElement): Applicant {
  const data = new FormData(form)
  const word = (key: string) => String(data.get(key) ?? '').trim() || null
  const upper = (key: string) => word(key)?.toUpperCase() ?? null
  const number = (key: string) => word(key) === null ? null : Number(word(key))
  const money = (key: string) => {
    const amount = number(key)
    return amount == null ? null : { amount, currency: upper(key + 'Currency') ?? '' }
  }
  const bands = { listening: number('listening'), reading: number('reading'), writing: number('writing'), speaking: number('speaking') }
  const moi = word('moi')
  return {
    citizenship: upper('citizenship'), residence: upper('residence'), qualificationCountry: upper('qualificationCountry'),
    targetLevel: number('targetLevel'), previousLevel: number('previousLevel'), subject: word('subject'),
    gradeScale: word('gradeScale'), grade: number('grade'), category: word('category'), specialization: word('specialization'),
    workMonths: number('workMonths'), budget: money('budget'), sponsorFunds: money('sponsorFunds'), moiEvidence: moi == null ? null : moi === 'yes',
    tests: scoreTypes.flatMap(([test, label]) => {
      const overall = number(test)
      const componentBands = test === 'ielts' && Object.values(bands).some(value => value != null) ? bands : null
      return overall == null && !componentBands ? [] : [{ test, scale: word(`${test}Scale`) ?? label, overall, bands: componentBands }]
    }),
  }
}

export function readAge(form: HTMLFormElement) {
  const age = new FormData(form).get('age')
  return typeof age === 'string' && age !== '' ? Number(age) : null
}

export function programmeId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
}
