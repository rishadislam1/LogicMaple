import type { components } from '../api/schema'

type Schemas = components['schemas']
export type Value = string | number | boolean | null | Value[] | { [property: string]: Value }
export type Model = { [property: string]: Value }
type Label = [string, string]
export type FormSchema = Record<string, Field>
export type Field = {
  label: Label
  schema?: FormSchema
  many?: boolean
  type?: 'date' | 'url' | 'checkbox' | 'id' | 'number' | 'datetime-local'
  optional?: boolean
  maxLength?: number
  options?: { value: string | number; label: string }[]
  visible?: (model: Model) => boolean
}
const names: FormSchema = {
  language: { label: ['Language tag', 'ভাষার ট্যাগ'] }, name: { label: ['Name or alias', 'নাম বা বিকল্প নাম'] }
}
const evidence: FormSchema = {
  url: { label: ['Official source URL', 'অফিসিয়াল উৎসের লিংক'], type: 'url' },
  checkedOn: { label: ['Checked on', 'যাচাইয়ের তারিখ'], type: 'date' },
  note: { label: ['Evidence note', 'প্রমাণের নোট'] },
}
const source: Field = { label: ['Evidence', 'প্রমাণ'], schema: evidence }
const from: Field = { label: ['Effective from', 'শুরুর তারিখ'], type: 'date' }
const until: Field = { label: ['End date, exclusive', 'শেষ তারিখ'], type: 'date' }
const aliases: Field = { label: ['Names and aliases', 'নাম ও বিকল্প নাম'], schema: names, many: true }
export const destinationFields: FormSchema = {
  names: aliases,
  territory: { label: ['Territory name', 'অঞ্চলের নাম'] },
  recognitionAuthority: { label: ['Recognition authority', 'স্বীকৃতি কর্তৃপক্ষ'] },
  region: { label: ['Region', 'ভৌগোলিক অঞ্চল'] },
  studentWorkRules: { label: ['Student work rules and scope from the cited source', 'উৎস অনুযায়ী শিক্ষার্থীর কাজের নিয়ম ও পরিধি'], optional: true, maxLength: 200 },
  membership: { label: ['Membership periods', 'সদস্যপদের সময়কাল'], many: true, schema: {
    from, until, eu: { label: ['EU member', 'ইইউ সদস্য'], type: 'checkbox' },
    eea: { label: ['EEA member', 'ইইএ সদস্য'], type: 'checkbox' }, evidence: source,
  } },
  applicantCategories: { label: ['Applicant categories', 'আবেদনকারীর বিভাগ'], many: true, schema: {
    code: { label: ['Category key', 'বিভাগের কী'] }, description: { label: ['Description', 'বর্ণনা'] }, evidence: source,
  } },
  cities: { label: ['Cities', 'শহর'], many: true, schema: {
    code: { label: ['City key', 'শহরের কী'] }, names: aliases,
  } },
  evidence: source,
}
export const institutionFields: FormSchema = {
  names: aliases,
  ownership: { label: ['Ownership', 'মালিকানা'] },
  officialDomains: { label: ['Official domains', 'অফিসিয়াল ডোমেইন'], many: true },
  externalIds: { label: ['External identifiers', 'বাহ্যিক শনাক্তকারী'], many: true, schema: {
    registry: { label: ['Registry', 'রেজিস্ট্রি'] }, value: { label: ['Identifier', 'শনাক্তকারী'] },
  } },
  campuses: { label: ['Campuses', 'ক্যাম্পাস'], many: true, schema: {
    id: { label: ['Campus ID', 'ক্যাম্পাস আইডি'], type: 'id' },
    destinationCode: { label: ['Destination code', 'গন্তব্য কোড'] }, cityCode: { label: ['City key', 'শহরের কী'] }, names: aliases,
  } },
  accreditation: { label: ['Accreditation and recognition', 'অ্যাক্রেডিটেশন ও স্বীকৃতি'], many: true, schema: {
    authority: { label: ['Authority', 'কর্তৃপক্ষ'] }, decision: { label: ['Decision', 'সিদ্ধান্ত'] },
    from, until, evidence: source,
  } },
  evidence: source,
}

export function initial(field: Field): Value {
  if (field.many) return []
  if (field.schema) return blank(field.schema)
  if (field.type === 'checkbox') return false
  if (field.type === 'id') return crypto.randomUUID()
  if (field.optional || field.type === 'number' || field.options) return null
  return field.type === 'date' ? null : ''
}

export function blank(schema: FormSchema): Model {
  return Object.fromEntries(Object.entries(schema).map(([name, field]) => [name, initial(field)]))
}

export function asForm(facts: Schemas['InstitutionFacts'] | Schemas['DestinationFacts']): Model {
  return facts as unknown as Model
}
