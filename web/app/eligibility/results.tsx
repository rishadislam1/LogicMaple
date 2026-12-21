import type { Match, Translate } from './model'

const reasons: Record<string, [string, string]> = {
  'requirement-met': ['Recorded requirement met', 'নথিভুক্ত শর্ত পূরণ হয়েছে'],
  'requirement-not-met': ['Recorded requirement not met', 'নথিভুক্ত শর্ত পূরণ হয়নি'],
  'missing-evidence': ['More applicant evidence is needed', 'আবেদনকারীর আরও প্রমাণ প্রয়োজন'],
  'conflicting-requirements': ['Published requirements conflict', 'প্রকাশিত শর্তগুলো পরস্পরবিরোধী'],
  'different-scale-or-currency': ['The score scale or currency differs from the source', 'উৎসের স্কেল বা মুদ্রা ভিন্ন'],
  'scope-unconfirmed': ['Confirm which applicant pathway applies', 'প্রযোজ্য আবেদনকারী পথ নিশ্চিত করুন'],
  'unlisted-scope': ['The selected category or specialization is outside this programme', 'বিভাগ বা বিশেষায়ন এই প্রোগ্রামের অন্তর্ভুক্ত নয়'],
  'manual-exception': ['Review this published exception', 'প্রকাশিত ব্যতিক্রমটি যাচাই করুন'],
  'manual-rule': ['The published wording requires individual review', 'প্রকাশিত শর্ত আলাদাভাবে যাচাই করতে হবে'],
  'missing-published-gates': ['More published entry evidence is needed', 'ভর্তির আরও প্রকাশিত প্রমাণ প্রয়োজন'],
  'different-level': ['Different degree level', 'ভিন্ন ডিগ্রির স্তর'],
}

export function MatchList({ matches, t, simulator = false }: { matches: Match[]; t: Translate; simulator?: boolean }) {
  const states: Record<string, string> = { matched: t('Matched', 'মিলেছে'), failed: t('Failed', 'পূরণ হয়নি'),
    'needs-review': t('Needs review', 'যাচাই প্রয়োজন') }
  return <div className="eligibility-matches">
    {matches.map(match => <article key={match.programme} className="eligibility-match">
      <h3>{simulator ? match.title : <a href={`/programmes/${match.programme}`}>{match.title}</a>}</h3>
      <p>{[match.institution, match.academicYear, `${t('Programme revision', 'প্রোগ্রাম সংস্করণ')} ${match.revision}`,
        `${t('Rules engine', 'নিয়মের ইঞ্জিন')} ${match.engineVersion}`].filter(Boolean).join(' · ')}</p>
      <p className="assessment-state" data-state={match.status}>{states[match.status] ?? match.status}</p>
      {Number(match.preferredMatched) > 0 && <p>{t('Preferred criteria met', 'পছন্দের শর্ত পূরণ হয়েছে')} {match.preferredMatched}</p>}
      <ul>{match.explanations.map((item, index) => <li key={`${item.metric}:${index}`}>
        <strong>{states[item.status] ?? item.status}</strong> · {reasons[item.reason] ? t(...reasons[item.reason]) : item.reason}
        {item.importance === 'preferred' && <> · {t('Preferred', 'পছন্দের')}</>}
        <p className="requirement-wording">{item.requirement}</p>
        <ul className="assessment-sources">{item.sources.map((source, i) => <li key={`${source.officialSource}:${i}`}>
          <a href={source.officialSource} rel="noreferrer">{t('Official source', 'অফিসিয়াল উৎস')}</a> · <time dateTime={source.checkedOn}>{source.checkedOn}</time>
        </li>)}</ul>
      </li>)}</ul>
    </article>)}
  </div>
}
