export const labels:Record<string,[string,string]>={
  search:['Explore','অনুসন্ধান'],countries:['Countries','দেশ'],scholarships:['Scholarships','বৃত্তি'],deadlines:['Deadlines','সময়সীমা'],
  'tools/eligibility':['Eligibility','যোগ্যতা'],me:['My home','আমার পাতা'],about:['About','পরিচিতি'],faq:['FAQ','প্রশ্নোত্তর'],
  help:['Help','সহায়তা'],contact:['Contact','যোগাযোগ'],policies:['Policies','নীতিমালা'],report:['Corrections','সংশোধন'],
  stories:['Experiences','অভিজ্ঞতা'],courses:['Academy','একাডেমি'],articles:['Articles','প্রবন্ধ'],tutorials:['Tutorials','টিউটোরিয়াল'],
  videos:['Videos','ভিডিও'],tools:['Student tools','শিক্ষার্থী টুল'],cart:['Cart','কার্ট'],'me/support':['Support tickets','সহায়তার টিকিট'],
  'me/orders':['Orders','অর্ডার'],'me/saved':['Shortlists','তালিকা'],'me/reading':['My reading','আমার পাঠাগার'],
  'me/learning':['My courses','আমার কোর্স'],'me/settings':['Account','অ্যাকাউন্ট'],programmes:['Programmes','প্রোগ্রাম'],
  universities:['Universities','বিশ্ববিদ্যালয়'],'me/applications':['Applications','আবেদন'],'me/videos':['Video history','ভিডিও ইতিহাস'],services:['Studio services','স্টুডিও সেবা'],'me/projects':['Project enquiries','প্রজেক্ট অনুরোধ']
}
export const defaults={version:0,header:Object.keys(labels).slice(0,6),footer:Object.keys(labels).slice(6,22).concat('services','me')}
