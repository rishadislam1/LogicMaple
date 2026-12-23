'use client'
import {useState} from 'react'
import {useCopy} from '../assessments/copy'
import '../courses/academy.css'
import '../tools/tools.css'
import './site.css'

export function Guide({section}:{section:string}){
  const t=useCopy()
  const [query,search]=useState('')
  const titles:Record<string,string>={
    about:t('About LogicMaple','লজিকম্যাপল পরিচিতি'),faq:t('Frequently asked questions','সাধারণ প্রশ্ন'),
    help:t('How can we help?','কীভাবে সাহায্য করতে পারি?'),contact:t('Contact us','যোগাযোগ'),
    policies:t('Policies','নীতিমালা'),'policies/privacy':t('Privacy','গোপনীয়তা'),'policies/terms':t('Terms of use','ব্যবহারের শর্ত'),
    'policies/refunds':t('Refund policy','অর্থ ফেরত নীতি'),'policies/accessibility':t('Accessibility','অভিগম্যতা'),
    'policies/community':t('Community guidelines','আলোচনার নিয়ম')}
  const sections:Record<string,string[][]>={
    about:[
      [t('Plan your studies','পড়াশোনার পরিকল্পনা'),t('Compare European university programmes, check published requirements and track deadlines for free. You choose where to apply and submit directly to the institution.','বিনামূল্যে ইউরোপীয় প্রোগ্রাম তুলনা করুন, শর্ত ও সময়সীমা দেখুন। সরাসরি প্রতিষ্ঠানে আবেদন করুন।'),'/search'],
      [t('Learn at your pace','নিজের গতিতে শিখুন'),t('Read articles and tutorials or watch public videos for free. Academy courses are separate, one-time purchases.','প্রবন্ধ, টিউটোরিয়াল ও ভিডিও বিনামূল্যে। একাডেমি কোর্স একবার কিনতে হয়।'),'/courses'],
      [t('Read student stories','শিক্ষার্থীদের গল্প'),t('Members choose to share their own experiences. Stories are reviewed before publication and can be withdrawn.','শিক্ষার্থীরা স্বেচ্ছায় অভিজ্ঞতা জানান। প্রকাশের আগে পর্যালোচনা হয় এবং পরে প্রত্যাহার করা যায়।'),'/stories']],
    contact:[
      [t('Private support','ব্যক্তিগত সহায়তা'),t('Sign in to open a ticket about your account, course or order. Include the page and what happened. Return to the ticket to read replies.','অ্যাকাউন্ট, কোর্স বা অর্ডারের জন্য সাইন ইন করে টিকিট খুলুন। পৃষ্ঠা ও সমস্যা লিখুন। উত্তর টিকিটে দেখুন।'),'/me/support'],
      [t('Report a correction','ভুল জানান'),t('Send the affected page, the incorrect detail and an official source for review.','সংশ্লিষ্ট পৃষ্ঠা, ভুল তথ্য ও সরকারি উৎস পর্যালোচনার জন্য পাঠান।'),'/report']],
    'policies/privacy':[
      [t('Your account data','অ্যাকাউন্টের তথ্য'),t('We use account details for sign-in, learning progress for resuming study and order records for purchase access. Review sessions, export account data or request removal in Settings.','সাইন ইন, শিক্ষা চালিয়ে যাওয়া ও কেনাকাটার জন্য সংশ্লিষ্ট তথ্য ব্যবহার হয়। সেটিংসে সেশন, তথ্য রপ্তানি ও অপসারণের বিকল্প দেখুন।'),'/me/settings'],
      [t('Private and shared content','ব্যক্তিগত ও প্রকাশ্য তথ্য'),t('Authorized staff can read support messages. Only publish stories you want others to see. External student assistant processing requires consent per request. You can delete saved tool history separately.','অনুমোদিত কর্মীরা টিকিট পড়তে পারেন। গল্প প্রকাশ্য। বাহ্যিক সহায়কের জন্য প্রতিবার সম্মতি লাগে। সংরক্ষিত ইতিহাস মুছতে পারেন।'),'/me/tools']],
    'policies/terms':[
      [t('Using the directory','তালিকার ব্যবহার'),t('Verify requirements, fees and dates with the institution. LogicMaple does not apply on your behalf or guarantee admission.','শর্ত, ফি ও তারিখ প্রতিষ্ঠানে যাচাই করুন। লজিকম্যাপল আবেদন করে না বা ভর্তি নিশ্চিত করে না।'),'/programmes'],
      [t('Access and conduct','ব্যবহার ও আচরণ'),t('Keep your account private. Use paid materials through your own purchase. Share only content you have permission to publish and follow the community guidelines.','অ্যাকাউন্ট ব্যক্তিগত রাখুন। নিজের কেনা উপকরণ ব্যবহার করুন। প্রকাশের অনুমতি আছে এমন বিষয় শেয়ার করুন ও নিয়ম মানুন।'),'/policies/community']],
    'policies/refunds':[
      [t('Request a review','পর্যালোচনা চান'),t('Open a paid order and choose the refund option. Explain the issue once. A request starts a review and does not confirm a refund. Check the order for the decision and refunded amount.','পরিশোধিত অর্ডারে অর্থ ফেরতের বিকল্প বাছুন। সমস্যা লিখুন। পর্যালোচনা শেষে সিদ্ধান্ত ও ফেরতের পরিমাণ অর্ডারে দেখুন।'),'/me/orders'],
      [t('If a request is pending','অনুরোধ অপেক্ষমাণ থাকলে'),t('Avoid duplicate requests. Contact support with your order reference if you cannot request a review or need help with access after a refund. Never send card details.','একই অনুরোধ আবার পাঠাবেন না। সমস্যায় অর্ডার নম্বর দিয়ে সহায়তা চান। কার্ডের তথ্য দেবেন না।'),'/me/support']],
    'policies/accessibility':[
      [t('Navigate by keyboard','কীবোর্ড ব্যবহার'),t('Use Tab to reach Skip to content. Press Enter to follow links and Escape to close the menu. Choose the language or theme in the header.','ট্যাব দিয়ে মূল বিষয়বস্তুতে যান। এন্টার দিয়ে লিংক খুলুন ও এস্কেপ দিয়ে মেনু বন্ধ করুন। উপরে ভাষা বা থিম বাছুন।'),'/help'],
      [t('Report a barrier','প্রতিবন্ধকতা জানান'),t('Tell us the page, device or assistive technology, and the task you could not finish. Ask for an alternative format in your ticket.','পৃষ্ঠা, ডিভাইস ও অসমাপ্ত কাজ জানান। টিকিটে বিকল্প বিন্যাস চাইতে পারেন।'),'/me/support']]
  }
  const faq=[
    [t('How do I save a programme?','প্রোগ্রাম কীভাবে রাখব?'),t('Use Save on a programme and open Shortlists to compare your choices.','প্রোগ্রাম সংরক্ষণ করে তালিকায় তুলনা করুন।'),'/me/saved'],
    [t('Where are my deadlines?','সময়সীমা কোথায়?'),t('Track a round on the calendar. Check the original time zone and official source before applying.','ক্যালেন্ডারে পর্ব অনুসরণ করুন। আবেদনের আগে সময় অঞ্চল ও উৎস যাচাই করুন।'),'/deadlines'],
    [t('How do I resume a course?','কোর্স চালিয়ে যাব কীভাবে?'),t('Sign in with the purchasing account and select a course in My courses.','ক্রয়ের অ্যাকাউন্টে সাইন ইন করে আমার কোর্স থেকে বাছুন।'),'/me/learning'],
    ...sections.contact,...sections['policies/refunds']]
  const all=section==='faq'?faq:section==='help'?[...faq,...Object.entries(sections).filter(([k])=>k!=='contact'&&!k.endsWith('refunds')).flatMap(([k,v])=>v.map(([q,a])=>[titles[k]+' · '+q,a,'/'+k]))]:sections[section]??[]
  const matches=all.filter(row=>row.join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="academy site-copy lm-tools"><title>{titles[section]+' | LogicMaple'}</title>
    <header className="academy-hero"><strong>LogicMaple</strong><h1>{titles[section]}</h1>{section==='about'&&<p>Intelligent and sustainable growth</p>}</header>
    <nav>{Object.entries(titles).filter(([k])=>k!==section&&(!k.includes('/')||section.startsWith('policies'))).map(([k,v])=><a key={k} href={'/'+k}>{v}</a>)}</nav>
    {section==='help'&&<><label>{t('Search help','সহায়তা খুঁজুন')}<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
      <p role="status">{matches.length?t('Results','ফলাফল')+' · '+matches.length:t('No matches. Try a shorter phrase or contact support.','কিছু পাওয়া যায়নি। ছোট শব্দ বা সহায়তা চেষ্টা করুন।')}</p>
      {query&&<button onClick={()=>search('')}>{t('Clear search','মুছুন')}</button>}</>}
    {matches.map(([q,a,url])=><article key={q}><h2><a href={url}>{q} →</a></h2><p>{a}</p></article>)}
    <p><a href="/me/support">{t('Open or track a support ticket','সহায়তার টিকিট খুলুন বা দেখুন')} →</a></p>
  </section>
}
