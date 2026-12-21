import { levels } from '../admissions/labels'
import { scoreTypes, type Applicant, type Programme, type Translate } from './model'

export function ApplicantFields({ applicant, programme, stage, ageRelevant, t, bn }: {
  applicant: Applicant; programme?: Programme; stage?: number; ageRelevant?: boolean; t: Translate; bn: boolean
}) {
  const country = (name: keyof Applicant, label: string) => <label>{label}<input name={name} maxLength={2}
    autoCapitalize="characters" pattern="[A-Za-z]{2}" defaultValue={String(applicant[name] ?? '')}/></label>
  const level = (name: 'targetLevel' | 'previousLevel', label: string) => <label>{label}
    <select name={name} defaultValue={String(applicant[name] ?? '')}>
      <option value="">{t('Unknown or undecided', 'অজানা বা অনির্ধারিত')}</option>
      {levels.map(([en, local], index) => <option value={index} key={en}>{bn ? local : en}</option>)}
    </select>
  </label>
  const ielts = applicant.tests?.find(test => test.test === 'ielts')
  return <>
    <fieldset hidden={stage !== undefined && stage !== 0}>
      <legend>{t('Applicant and education', 'আবেদনকারী ও শিক্ষা')}</legend>
      <p>{t('Use two-letter country codes, for example BD, FR or IN. Each field is optional.', 'BD, FR বা IN-এর মতো দুই অক্ষরের দেশের কোড ব্যবহার করুন। প্রতিটি ক্ষেত্র ঐচ্ছিক।')}</p>
      <div className="eligibility-fields">
        {country('citizenship', t('Citizenship', 'নাগরিকত্ব'))}
        {country('residence', t('Country of residence', 'বসবাসের দেশ'))}
        {country('qualificationCountry', t('Country of qualification', 'যোগ্যতার দেশ'))}
        {level('targetLevel', t('Target degree level', 'লক্ষ্য ডিগ্রির স্তর'))}
        {level('previousLevel', t('Previous degree level', 'আগের ডিগ্রির স্তর'))}
        <label>{t('Previous subject or subject code', 'আগের বিষয় বা বিষয় কোড')}<input name="subject" maxLength={80} defaultValue={applicant.subject ?? ''}/></label>
        {programme ? <label>{t('Official applicant category', 'অফিসিয়াল আবেদনকারী বিভাগ')}
          <select name="category" defaultValue={applicant.category ?? ''}>
            <option value="">{t('Unknown', 'অজানা')}</option>
            {programme.draft.categories.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}
          </select>
        </label> : <label>{t('Official applicant category code', 'অফিসিয়াল আবেদনকারী বিভাগ কোড')}<input name="category" maxLength={80} defaultValue={applicant.category ?? ''}/></label>}
        {programme && programme.draft.specializations.length > 0 && <label>{t('Specialization', 'বিশেষায়ন')}
          <select name="specialization" defaultValue={applicant.specialization ?? ''}>
            <option value="">{t('Unknown', 'অজানা')}</option>
            {programme.draft.specializations.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </label>}
      </div>
    </fieldset>
    <fieldset hidden={stage !== undefined && stage !== 1}>
      <legend>{t('Grades and tests', 'ফলাফল ও পরীক্ষা')}</legend>
      <div className="eligibility-fields">
        <label>{t('Grade or CGPA', 'গ্রেড বা সিজিপিএ')}<input type="number" min={0} max={1000} step="any" name="grade" defaultValue={applicant.grade ?? ''}/></label>
        <label>{t('Exact grading scale', 'সঠিক গ্রেডিং স্কেল')}<input name="gradeScale" maxLength={32} placeholder="CGPA 4.0" defaultValue={applicant.gradeScale ?? ''}/></label>
        <label>{t('Medium-of-instruction evidence', 'শিক্ষার মাধ্যমের প্রমাণ')}
          <select name="moi" defaultValue={applicant.moiEvidence == null ? '' : applicant.moiEvidence ? 'yes' : 'no'}>
            <option value="">{t('Unknown', 'অজানা')}</option><option value="yes">{t('Available', 'আছে')}</option><option value="no">{t('Unavailable', 'নেই')}</option>
          </select>
        </label>
      </div>
      <details open={!!applicant.tests?.length}>
        <summary>{t('Language and standardized test scores', 'ভাষা ও মানসম্মত পরীক্ষার ফল')}</summary>
        {scoreTypes.map(([test, label]) => {
          const score = applicant.tests?.find(entry => entry.test === test)
          return <div className="eligibility-fields" key={test}>
            <label>{label} {t('overall', 'সামগ্রিক')}<input name={test} min={0} max={test === 'ielts' ? 9 : 1000}
              step={test === 'ielts' ? .5 : 'any'} type="number" defaultValue={score?.overall ?? ''}/></label>
            <label>{label} {t('scale', 'স্কেল')}<input name={`${test}Scale`} maxLength={32} defaultValue={score?.scale ?? label}/></label>
          </div>
        })}
        <div className="eligibility-fields">
          {([['listening', 'Listening', 'শোনা'], ['reading', 'Reading', 'পড়া'], ['writing', 'Writing', 'লেখা'], ['speaking', 'Speaking', 'বলা']] as const)
            .map(([key, en, local]) => <label key={key}>IELTS {t(en, local)}<input name={key} type="number" step={.5} min={0} max={9}
              defaultValue={ielts?.bands?.[key] ?? ''}/></label>)}
        </div>
      </details>
    </fieldset>
    <fieldset hidden={stage !== undefined && stage !== 2}>
      <legend>{t('Experience and funding', 'অভিজ্ঞতা ও অর্থায়ন')}</legend>
      <div className="eligibility-fields">
        <label>{t('Work experience in months', 'কাজের অভিজ্ঞতা, মাসে')}<input type="number" min={0} max={960} name="workMonths" defaultValue={applicant.workMonths ?? ''}/></label>
        {([['budget', 'Budget', 'বাজেট'], ['sponsorFunds', 'Sponsor funds', 'স্পনসরের তহবিল']] as const).map(([field, en, local]) =>
          <div className="eligibility-fields money-fields" key={field}>
            <label>{t(en, local)}<input type="number" min={0} max={1000000000} step="any" name={field} defaultValue={applicant[field]?.amount ?? ''}/></label>
            <label>{t(`${en} currency code`, `${local} মুদ্রা কোড`)}<input name={`${field}Currency`} pattern="[A-Za-z]{3}" maxLength={3}
              defaultValue={applicant[field]?.currency ?? ''} placeholder="BDT"/></label>
          </div>)}
        {ageRelevant && <label>{t('Age for this programme’s rule', 'এই প্রোগ্রামের নিয়মের জন্য বয়স')}
          <input name="age" type="number" min={13} max={120} aria-describedby="eligibility-age-note"/>
          <small id="eligibility-age-note">{t('Used for this assessment only.', 'শুধু এই মূল্যায়নের জন্য ব্যবহৃত হবে।')}</small>
        </label>}
      </div>
    </fieldset>
  </>
}
