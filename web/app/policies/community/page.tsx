'use client'
import {useCopy} from '../../assessments/copy'
import '../../community/community.css'

export default function Page(){
  const t=useCopy()
  return <><title>{t('Community guidelines','আলোচনার নিয়ম')+' | LogicMaple'}</title>
    <section className="community"><h1>{t('Community guidelines','আলোচনার নিয়ম')}</h1>
      <p>{t('Discuss the work respectfully. Keep course questions inside your class. Submit only your own experience.','সম্মানজনকভাবে আলোচনা করুন। কোর্সের প্রশ্ন শ্রেণিতে রাখুন। নিজের অভিজ্ঞতা লিখুন।')}</p>
      <p>{t('Never post contact details, private documents, admission letters, results, promotions or guarantees. No links or attachments.','যোগাযোগের তথ্য, ব্যক্তিগত নথি, ভর্তির চিঠি, ফলাফল, প্রচার বা নিশ্চয়তা প্রকাশ করবেন না। লিংক ও ফাইল নিষিদ্ধ।')}</p>
      <p>{t('Moderators check posts before publication. Reporting hides a post pending review. Rejected posts can be appealed. Withdraw your own posts at any time.','প্রকাশের আগে পর্যালোচনা হয়। রিপোর্ট করলে লেখা আড়াল হয়। প্রত্যাখ্যানের পর আপিল বা লেখা প্রত্যাহার করতে পারেন।')}</p>
      <a href="/stories">{t('Student experiences','অভিজ্ঞতা')}</a><a href="/report">{t('Request a correction','সংশোধন')}</a></section>
  </>
}
