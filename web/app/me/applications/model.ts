import type {components} from '../../api/schema'

export type Schema=components['schemas']
export type Plan=Schema['PlanDetails']
export type Step=Schema['PlanStep']
export type T=(en:string,bn:string)=>string
export const path='/v1/admissions/applications'
export const statuses:Record<string,[string,string]>={
  planning:['Planning','পরিকল্পনা'],preparing:['Preparing','প্রস্তুতি'],applied:['Applied','আবেদন করেছি'],
  offer:['Offer','অফার'],closed:['Closed','শেষ']
}
export const kinds:Record<string,[string,string]>={task:['Task','কাজ'],document:['Document','নথি'],visa:['Visa','ভিসা']}
export const blank=():Plan=>({target:'',intake:'',apply:'',programme:null,round:null,status:'planning',deadline:null,
  steps:[],notes:'',offer:'',respondBy:null,outcome:''})
export function reminders(plan:Plan,today:string,t:T){
  if(plan.status==='closed')return []
  return [
    ...plan.steps.filter(s=>!s.done&&(s.remind||s.due)&&(s.remind||s.due)!<=today).map(s=>s.title),
    ...(plan.respondBy&&plan.respondBy<=today?[t('Offer response due','অফারের উত্তর দেওয়ার সময়')]:[]),
    ...(plan.deadline&&plan.deadline<=today&&['planning','preparing'].includes(plan.status)?[t('Application due','আবেদনের সময়')]:[])
  ]
}
export const templates=[
  ['CV','জীবনবৃত্তান্ত',`[Name] · [Email] · [Portfolio]
Education
[Degree, institution, dates, verified grades]
Experience
[Role, organisation, dates] — [Action and measurable result]
Projects and research
[Question, method, your contribution and outcome]
Skills and languages
[Skill, evidence or certificate, date]`],
  ['Motivation letter','প্রেরণাপত্র',`Dear Admissions Committee,
I am applying to [programme] for [intake] because [specific academic goal].
In [course or project], I [personal contribution]. This taught me [insight].
I hope to explore [question] through [specific module or research opportunity] at [institution].
After graduating, I plan to [goal and next steps].
Sincerely,
[Name]`],
  ['MOI request','শিক্ষার মাধ্যমের সনদ অনুরোধ',`Subject: Request for a medium of instruction certificate
Dear Registrar,
I completed [qualification] at [institution] during [dates]. My student number was [ID].
Please issue a signed certificate stating the language of instruction and assessment recorded for my programme.
Please let me know the required documents, fees and collection process.
Thank you,
[Name and contact]`],
  ['Sponsor letter','স্পনসর চিঠি',`[Date]
To whom it may concern,
I, [sponsor name], am [relationship] to [student]. I intend to contribute [amount and currency] toward [specific costs] for [programme, institution and dates].
The funds will come from [documented source]. I attach [supporting evidence].
[Contact details]
[Signature]`]
] as const
