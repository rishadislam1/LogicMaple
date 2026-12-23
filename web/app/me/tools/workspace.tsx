'use client'
import {useEffect,useEffectEvent,useState} from 'react'
import type {Schema} from '../../articles/model'
import {api,eligibilityHeaders} from '../../eligibility/client'
import {useRequest} from '../../tools/request'
import {useCopy} from '../../assessments/copy'

function download(text:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
  a.download='LogicMaple.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export function Workspace({programme}:{programme?:string}){
  const t=useCopy()
  const labels={
    assistant:t('Programme assistant','প্রোগ্রাম সহায়ক'),sop:t('Statement of purpose','উদ্দেশ্যপত্র'),
    cv:t('CV draft','সিভি খসড়া'),essay:t('Scholarship essay feedback','বৃত্তির প্রবন্ধ পর্যালোচনা'),
    checklist:t('Transcript and document review','ট্রান্সক্রিপ্ট ও নথি পর্যালোচনা'),
    roadmap:t('Study roadmap','পড়াশোনার পরিকল্পনা'),interview:t('Practice interview','সাক্ষাৎকার অনুশীলন')}
  const hints={
    assistant:t('Ask about a requirement in English','ইংরেজিতে শর্ত সম্পর্কে প্রশ্ন করুন'),
    sop:t('Goal, preparation, programme fit, plans','লক্ষ্য, প্রস্তুতি, প্রোগ্রামের উপযোগিতা, পরিকল্পনা'),
    cv:t('Profile, education, experience, skills','পরিচিতি, শিক্ষা, অভিজ্ঞতা, দক্ষতা'),
    essay:t('Paste your essay','আপনার প্রবন্ধ লিখুন'),
    checklist:t('List the documents and transcript fields you have','আপনার নথি ও ট্রান্সক্রিপ্টের তথ্যের তালিকা দিন'),
    roadmap:t('Study goal and current preparation','পড়ার লক্ষ্য ও বর্তমান প্রস্তুতি'),
    interview:t('Target and relevant experience','লক্ষ্য ও প্রাসঙ্গিক অভিজ্ঞতা')}
  const [feature,choose]=useState<keyof typeof labels>('assistant')
  const [history,save]=useState<Schema['ToolRecord'][]>()
  const [result,show]=useState<Schema['ToolResult']>()
  const [external,rank]=useState(false)
  const {run,status,busy,say}=useRequest()
  async function refresh(signal:AbortSignal){
    const {data,response}=await api.GET('/v1/admissions/tools/history',{signal})
    if(!data)throw response.status
    save(data)
  }
  const load=useEffectEvent(()=>{void run(refresh)})
  useEffect(()=>{load()},[])
  const title=t('My student tools','আমার শিক্ষার্থী টুল')
  return <><title>{title+' | LogicMaple'}</title><h1>{title}</h1>
    <nav><a href="/tools">{t('All tools','সব টুল')}</a><a href="/search?kind=programmes">{t('Choose a programme on its detail page','বিস্তারিত পৃষ্ঠায় প্রোগ্রাম বাছুন')}</a></nav>
    {status}
    {history&&<>
      <label>{t('Free tool','বিনামূল্যের টুল')}<select disabled={busy} value={feature} onChange={e=>{choose(e.target.value as keyof typeof labels);show(undefined);rank(false);say('')}}>
        {Object.entries(labels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <form key={feature} onSubmit={e=>{
        e.preventDefault()
        const form=e.currentTarget
        const fields=new FormData(form)
        show(undefined)
        void run(async signal=>{
          const {data,response}=await api.POST('/v1/admissions/tools/run',{signal,headers:await eligibilityHeaders(),
            body:{feature,text:String(fields.get('text')),programme:feature==='assistant'?programme??null:null,
              external,consent:fields.has('consent'),save:fields.has('save')}})
          if(!data)throw response.status
          show(data);rank(false)
          if(fields.has('save'))await refresh(signal)
        })
      }}>
        {feature==='assistant'&&<p>{programme?<a href={'/programmes/'+encodeURIComponent(programme)}>{t('Selected programme','নির্বাচিত প্রোগ্রাম')} · {programme}</a>:t('Select a programme first for cited answers.','উৎসসহ উত্তরের জন্য আগে প্রোগ্রাম বাছুন।')}</p>}
        <p>{t('Use your own facts, one per line. Omit IDs and sensitive details. Review English drafts before use. Nothing is submitted.','প্রতি লাইনে নিজের একটি তথ্য দিন। সংবেদনশীল তথ্য দেবেন না। ইংরেজি খসড়া যাচাই করুন। কোনো আবেদন জমা হয় না।')}</p>
        <label>{hints[feature]}<textarea name="text" rows={7} maxLength={4000} required/></label>
        {feature==='assistant'&&<>
          <label><input type="checkbox" checked={external} onChange={e=>rank(e.target.checked)}/> {t('Request external source ranking if available','সম্ভব হলে বাহ্যিক উৎস র‍্যাঙ্কিং চাই')}</label>
          {external&&<label><input name="consent" type="checkbox" required/> {t('I consent to sending this question and public evidence to the external provider for this request.','এই অনুরোধের প্রশ্ন ও প্রকাশ্য তথ্য বাহ্যিক সেবায় পাঠাতে সম্মত।')}</label>}
        </>}
        <label><input name="save" type="checkbox"/> {t('Save input and output to my private history','ব্যক্তিগত ইতিহাসে প্রশ্ন ও উত্তর রাখুন')}</label>
        <button disabled={busy||feature==='assistant'&&!programme}>{t('Run tool','চালান')}</button>
      </form>
      {result&&<article aria-live="polite"><h2>{labels[feature]}</h2><small>{result.mode} · v{result.version}</small>
        <p>{result.output}</p>
        {result.sources.map(s=><p key={s.id}><a href={s.url} rel="noreferrer">{s.attribution||s.url}</a> · {s.field} · {s.value} · {s.cycle} · {s.checked}</p>)}
        <button onClick={()=>download([result.output,...result.sources.map(s=>s.url+' '+s.checked)].join('\n'))}>{t('Export text','ডাউনলোড')}</button>
      </article>}
      <h2>{t('Saved history','সংরক্ষিত ইতিহাস')}</h2>
      {history.length===0?<p>{t('No saved work','কিছু সংরক্ষণ করা হয়নি')}</p>:<>
        <button disabled={busy} onClick={()=>{if(confirm(t('Delete all saved work?','সব সংরক্ষিত কাজ মুছবেন?')))void run(async signal=>{
          const {response}=await api.DELETE('/v1/admissions/tools/history',{headers:await eligibilityHeaders(),signal})
          if(!response.ok)throw response.status
          save([]);show(undefined)
        })}}>{t('Delete history','ইতিহাস মুছুন')}</button>
        {history.map(h=><article key={h.id}><details><summary>{h.feature} · {h.created.slice(0,10)}</summary>
          <p>{h.text}</p><p>{h.output}</p><button onClick={()=>download(h.output)}>{t('Export text','ডাউনলোড')}</button>
        </details></article>)}
      </>}
    </>}
  </>
}
