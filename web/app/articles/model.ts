import type {components} from '../api/schema'

export type Schema=components['schemas']
export type Content=Schema['ArticleContent']
export type Block=Schema['ArticleBlock']
export type Edition=Schema['Edition']
export const cms='/v1/articles/cms'
export const href=(a:{language:string;slug:string})=>'/articles/'+a.language+'/'+encodeURIComponent(a.slug)
export const search=(q:string)=>'/articles?q='+encodeURIComponent(q)
export const kinds:Record<string,[string,string]>={
  paragraph:['Paragraph','অনুচ্ছেদ'],heading:['Heading','শিরোনাম'],callout:['Callout','বিশেষ তথ্য'],
  table:['Table','সারণি'],code:['Code','কোড'],math:['Math','গণিত'],citation:['Citation','তথ্যসূত্র'],related:['Related link','সম্পর্কিত লিংক']
}
export const block=(kind:string):Block=>({kind,text:'',label:null,url:null})
export const blank=():Content=>({language:'en',slug:'',title:'',summary:'',author:{name:'',bio:''},topic:'',tags:'',series:'',blocks:[block('paragraph')]})
