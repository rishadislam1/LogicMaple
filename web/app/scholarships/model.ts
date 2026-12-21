import type { components } from '../api/schema'
import type { FormSchema, Field } from '../catalogue/field-model'

export type Schema = components['schemas']
export type T = (en:string,local:string)=>string
export const coverage: Record<string,[string,string]> = {
  full:['Full funding as stated by provider','প্রদানকারীর তথ্য অনুযায়ী পূর্ণ অর্থায়ন'],
  partial:['Partial funding','আংশিক অর্থায়ন'], unknown:['Coverage unconfirmed','অর্থায়ন অনিশ্চিত'],
}
export const certainty: Record<string,[string,string]> = {
  confirmed:['Confirmed','নিশ্চিত'],estimated:['Estimated','আনুমানিক'],unknown:['Unknown','অজানা'],
}
export const kinds: Record<string,[string,string]> = {
  stipend:['Stipend','ভাতা'],travel:['Travel','যাতায়াত'],tuition:['Tuition','টিউশন'],
  accommodation:['Accommodation','আবাসন'],other:['Other','অন্যান্য'],
}
export function awardFields(bn:boolean):FormSchema {
  const options = (labels:typeof coverage) => Object.entries(labels).map(([value,l])=>({value,label:l[bn?1:0]}))
  const numeric = (label:[string,string]):Field => ({label,type:'number',optional:true})
  return {
    title:{label:['Award title','বৃত্তির নাম']},cycle:{label:['Academic year starting','শিক্ষাবর্ষের শুরু'],type:'number'},
    provider:{label:['Provider','প্রদানকারী'],schema:{
      name:{label:['Provider name','প্রদানকারীর নাম']},website:{label:['Provider website','ওয়েবসাইট'],type:'url'},
      profile:{label:['Provider profile','পরিচিতি'],maxLength:1000},
    }},
    funding:{label:['Provider funding classification','অর্থায়নের ধরন'],options:options(coverage)},
    benefits:{label:['Funding component','অর্থায়নের অংশ'],many:true,schema:{
      kind:{label:['Component type','ধরন'],options:options(kinds)},
      coverage:{label:['Actual coverage and exclusions','সুবিধা ও বর্জন'],maxLength:500},
      amount:numeric(['Amount if stated','পরিমাণ']),currency:{label:['Currency code','মুদ্রা কোড'],optional:true,maxLength:3},
      basis:{label:['Payment period or basis','সময়কাল বা ভিত্তি']},
    }},
    quota:numeric(['Number of places if known','আসন সংখ্যা']),
    conditions:{label:['Eligibility','যোগ্যতা'],schema:{
      citizenships:{label:['Citizenship code','নাগরিকত্ব কোড'],many:true,maxLength:2},
      minAge:numeric(['Minimum age','সর্বনিম্ন বয়স']),maxAge:numeric(['Maximum age','সর্বোচ্চ বয়স']),
      minimumGrade:numeric(['Minimum grade (higher is better)','ন্যূনতম গ্রেড (বেশি হলে ভালো)']),
      gradeScale:{label:['Grade scale','গ্রেড স্কেল'],optional:true,maxLength:80},
      workMonths:numeric(['Minimum months worked','ন্যূনতম কাজের মাস']),
      wording:{label:['Official eligibility wording','যোগ্যতার বিবরণ'],maxLength:1000},
      complete:{label:['All conditions represented and verified, empty citizenship list means unrestricted',
        'সব শর্ত যাচাই হয়েছে, নাগরিকত্ব ফাঁকা হলে সবার জন্য প্রযোজ্য'],type:'checkbox'},
    }},
    call:{label:['Application dates','আবেদনের তারিখ'],schema:{
      opens:{label:['Opening date','শুরুর তারিখ'],type:'date',optional:true},
      deadline:{label:['Deadline','শেষ তারিখ'],type:'date',optional:true},
      certainty:{label:['Date certainty','তারিখের নিশ্চয়তা'],options:options(certainty)},
      zone:{label:['IANA time zone','সময় অঞ্চল'],optional:true,maxLength:100},
      wording:{label:['Source wording including cutoff time','সময়সহ মূল বিবরণ'],maxLength:500},
    }},
    applicationUrl:{label:['Official application URL','আবেদনের লিংক'],type:'url'},
    source:{label:['Evidence','প্রমাণ'],schema:{
      officialSource:{label:['Official source URL','উৎসের লিংক'],type:'url'},
      checkedOn:{label:['Checked on','যাচাইয়ের তারিখ'],type:'date'},
    }},
  }
}
