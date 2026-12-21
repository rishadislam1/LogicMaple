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
