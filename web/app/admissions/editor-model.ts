import { blank, type Field, type FormSchema, type Model } from '../catalogue/field-model'
import type { components } from '../api/schema'
import { levels, modalities, ruleKinds } from './labels'

type Draft = components['schemas']['ProgrammeDraft']
const source:Field = { label:['Evidence','প্রমাণ'],schema:{
  officialSource:{label:['Official HTTPS source','অফিসিয়াল HTTPS উৎস'],type:'url'},
  checkedOn:{label:['Checked on','যাচাইয়ের তারিখ'],type:'date'},
} }
const taxonomy:Field = {label:['Field taxonomy','বিষয়ের শ্রেণিবিন্যাস'],schema:{
  code:{label:['Field code','বিষয়ের কোড']},name:{label:['Field name','বিষয়ের নাম']},
}}
const id:Field={label:['ID','আইডি'],type:'id'}
const title:Field={label:['Name','নাম']}
const wording:Field={label:['Published wording','প্রকাশিত ভাষা'],maxLength:1500}
const num=(en:string,bn:string,optional=false):Field=>({label:[en,bn],type:'number',optional})
const options=(items:string[][],bn:boolean)=>items.map((names,index)=>({value:index,label:names[bn?1:0]}))
const records=(value:Model[string])=>Array.isArray(value)?value as Model[]:[]
const paired=(bn:boolean, choices:[string,string,string][])=>choices.map(([value,en,local])=>({value,label:bn?local:en}))
const country:Field={label:['Country code (uppercase)','দেশের কোড (বড় অক্ষর)'],maxLength:2,optional:true}

export function programmeFields(model:Model,bn:boolean):FormSchema {
  const choices=(key:string,value:string,label:string)=>records(model[key]).filter(x=>x[value] && x[label])
    .map(x=>({value:String(x[value]),label:String(x[label])}))
  const category:Field={label:['Applicant category','আবেদনকারীর বিভাগ'],options:choices('categories','code','label')}
  const specializationId:Field={label:['Specialization','বিশেষায়ন'],optional:true,options:choices('specializations','id','name')}
  return {
    title:{label:['Programme title','প্রোগ্রামের শিরোনাম']},
    academicYearStart:num('Academic year starts','শিক্ষাবর্ষ শুরু'),
    level:{label:['Degree level','ডিগ্রির স্তর'],options:options(levels,bn)},
    modality:{label:['Delivery mode','পাঠদানের ধরন'],options:options(modalities,bn)},
    durationMonths:num('Duration in months','মাসে সময়কাল'),
    language:{label:['Language','ভাষা']},
    requiredCredits:{label:['Required credits','প্রয়োজনীয় ক্রেডিট'],schema:{
      amount:num('Amount','পরিমাণ'),system:{label:['Credit system, such as ECTS','ক্রেডিট ব্যবস্থা']},
    }},
    field:taxonomy,source,
    specializations:{label:['Specializations','বিশেষায়ন'],many:true,schema:{id,name:title,field:taxonomy}},
    categories:{label:['Applicant categories','আবেদনকারীর বিভাগ'],many:true,schema:{
      code:{label:['Category code','বিভাগের কোড']},label:{label:['Category label','বিভাগের নাম']},
    }},
    fees:{label:['Tuition and fee components','টিউশন ও ফি'],many:true,schema:{
      name:title,amount:num('Amount, blank if unknown','পরিমাণ, অজানা হলে ফাঁকা',true),
      currency:{label:['Currency code','মুদ্রার কোড'],maxLength:3},basis:{label:['Fee basis','ফি প্রযোজ্য সময়']},category,source,
    }},
    rules:{label:['Language and entry rules','ভাষা ও ভর্তির নিয়ম'],many:true,schema:{
      kind:{label:['Rule type','নিয়মের ধরন'],options:options(ruleKinds,bn)},category,specializationId,
      minimum:num('Minimum','সর্বনিম্ন',true),scale:{label:['Scale','স্কেল'],optional:true},wording,source,
      moiAccepted:{label:['MOI decision from source','উৎসে শিক্ষার মাধ্যমের সিদ্ধান্ত'],optional:true,visible:row=>Number(row.kind)===4,
        options:[{value:'true',label:bn?'গ্রহণযোগ্য':'Confirmed accepted'},{value:'false',label:bn?'গ্রহণযোগ্য নয়':'Confirmed refused'}]},
      bands:{label:['IELTS component bands','IELTS অংশের ব্যান্ড'],visible:row=>row.kind===0,schema:{
        listening:num('Listening','শোনা',true),reading:num('Reading','পড়া',true),
        writing:num('Writing','লেখা',true),speaking:num('Speaking','বলা',true),
      }},
    }},
    exceptions:{label:['Exceptions','ব্যতিক্রম'],many:true,schema:{category,specializationId,wording,source}},
    eligibility:{label:['Structured eligibility rules','কাঠামোবদ্ধ যোগ্যতার নিয়ম'],many:true,schema:{
      metric:{label:['Criterion','মানদণ্ড'],options:paired(bn,[
        ['grade','Grade','গ্রেড'],['degree','Previous degree','আগের ডিগ্রি'],['subject','Previous subject','আগের বিষয়'],
        ['ielts','IELTS','IELTS'],['toefl','TOEFL','TOEFL'],['pte','PTE','PTE'],['duolingo','Duolingo','Duolingo'],['gre','GRE','GRE'],
        ['moi','Medium-of-instruction evidence','শিক্ষার মাধ্যমের প্রমাণ'],['age','Age','বয়স'],['work-months','Work months','কাজের মাস'],
        ['budget','Budget','বাজেট'],['sponsor-funds','Sponsor funds','স্পনসরের তহবিল'],
      ])},
      importance:{label:['Importance','গুরুত্ব'],options:paired(bn,[['hard','Required','আবশ্যক'],['preferred','Preferred','পছন্দের']])},
      operator:{label:['Comparison','তুলনা'],options:paired(bn,[['minimum','Minimum','সর্বনিম্ন'],['maximum','Maximum','সর্বোচ্চ'],
        ['equals','Equals','সমান'],['required-evidence','MOI evidence required','শিক্ষার মাধ্যমের প্রমাণ আবশ্যক'],
        ['moi-waiver','MOI waives this test','শিক্ষার মাধ্যমের প্রমাণে পরীক্ষা মওকুফ']])},
      amount:{...num('Threshold','সীমা',true),visible:row=>row.operator==='minimum'||row.operator==='maximum'},
      unit:{label:['Exact scale or currency code','নির্দিষ্ট স্কেল বা মুদ্রা কোড'],optional:true,maxLength:32,
        visible:row=>(row.operator==='minimum'||row.operator==='maximum') && row.metric!=='age' && row.metric!=='work-months'},
      value:{label:['Exact subject','সঠিক বিষয়'],optional:true,maxLength:80,visible:row=>row.operator==='equals'&&row.metric==='subject'},
      degreeValue:{label:['Prior degree required','প্রয়োজনীয় আগের ডিগ্রি'],visible:row=>row.operator==='equals'&&row.metric==='degree',
        options:levels.map(([en,local],index)=>({value:['Bachelor','Master','Integrated','Doctorate','Other'][index],label:bn?local:en}))},
      bands:{label:['Minimum IELTS bands','ন্যূনতম IELTS অংশের স্কোর'],visible:row=>row.metric==='ielts'&&row.operator==='minimum',schema:{
        listening:num('Listening','শোনা',true),reading:num('Reading','পড়া',true),
        writing:num('Writing','লেখা',true),speaking:num('Speaking','বলা',true),
      }},
      overrides:{label:['Replace a broader rule for the same criterion','একই মানদণ্ডের বিস্তৃত নিয়ম প্রতিস্থাপন করুন'],type:'checkbox'},
      scope:{label:['Applicant scope','আবেদনকারীর পরিধি'],schema:{category:{...category,optional:true},specialization:specializationId,
        citizenship:{...country,label:['Citizenship country code','নাগরিকত্বের দেশের কোড']},
        residence:{...country,label:['Residence country code','বসবাসের দেশের কোড']},
        qualificationCountry:{...country,label:['Qualification country code','যোগ্যতার দেশের কোড']},
      }},
      wording:{...wording,maxLength:500},source,
    }},
    intakes:{label:['Intakes','ভর্তির পর্ব'],many:true,schema:{
      id,name:title,successor:{label:['Replacement intake, if superseded','প্রতিস্থাপনকারী পর্ব'],optional:true,
        options:choices('intakes','id','name')},
      rounds:{label:['Application rounds','আবেদনের আহ্বান'],many:true,schema:{
        id,name:title,category,portal:{label:['Official application portal','অফিসিয়াল আবেদন পোর্টাল'],type:'url'},
        closed:{label:['Closed per source','উৎস অনুযায়ী বন্ধ'],type:'checkbox'},source,
        deadline:{label:['Deadline','সময়সীমা'],schema:{
          wording,rolling:{label:['Rolling deadline','চলমান সময়সীমা'],type:'checkbox'},
          localCutoff:{label:['Local cutoff','স্থানীয় সময়সীমা'],type:'datetime-local',visible:row=>!row.rolling},
          zoneId:{label:['IANA zone, such as Europe/Paris','IANA সময় অঞ্চল'],visible:row=>!row.rolling},
          offsetMinutes:{...num('Published UTC offset in minutes','UTC অফসেট মিনিটে',true),visible:row=>!row.rolling},
          precision:{label:['Cutoff precision','সময়সীমার নির্ভুলতা'],visible:row=>!row.rolling,
            options:options([['Date','তারিখ'],['Minute','মিনিট'],['Second','সেকেন্ড']],bn)},
        }},
      }},
    }},
  }
}

export function emptyProgramme():Model {
  return blank(programmeFields({},false))
}

export function toDraft(model:Model):Draft {
  const draft=model as unknown as Draft
  return {
    ...draft,
    eligibility:records(model.eligibility).map(rule=>{
      const operator=String(rule.operator)
      const metric=String(rule.metric)
      const numeric=operator==='minimum'||operator==='maximum'
      const {degreeValue,...record}=rule
      return { ...record, amount:numeric ? rule.amount : null,
        unit:numeric && metric!=='age' && metric!=='work-months' ? rule.unit : null,
        value:operator==='equals' ? metric==='degree' ? degreeValue : rule.value : null,
        bands:metric==='ielts' && operator==='minimum' ? rule.bands : null,
      } as NonNullable<Draft['eligibility']>[number]
    }),
    rules:draft.rules.map(rule=>{
      const moi = String(rule.moiAccepted)
      return {...rule, bands:rule.kind===0?rule.bands:null,
        moiAccepted:Number(rule.kind)===4 && (moi==='true'||moi==='false') ? moi==='true' : null}
    }),
    intakes:draft.intakes.map(intake=>({...intake,rounds:intake.rounds.map(round=>({...round,
      deadline:round.deadline.rolling
        ? {...round.deadline,localCutoff:null,zoneId:null,offsetMinutes:null,precision:null}
        : round.deadline,
    }))})),
  }
}
