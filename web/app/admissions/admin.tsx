'use client'

import { useEffect, useState } from 'react'
import { Brand } from '../brand'
import { createDirectoryClient } from '../api/client'
import type { components } from '../api/schema'
import { useSettings } from '../store'
import { Fields } from '../catalogue/fields'
import type { Model } from '../catalogue/field-model'
import { pickName } from '../catalogue/names'
import { RuleSimulator } from '../eligibility/simulator'
import { emptyProgramme, programmeFields, toDraft } from './editor-model'
import '../catalogue/catalogue.css'
import './programme.css'

type Schema=components['schemas']
const api=createDirectoryClient()

export default function ProgrammeAdmin({ reportedId }: { reportedId?: string }) {
  const language=useSettings().language
  const bn=language==='bn'
  const t=(en:string,local:string)=>bn?local:en
  const [rights,setRights]=useState<Schema['AdmissionsPermissions']>()
  const [failure,fail]=useState(0)
  const [results,setResults]=useState<Schema['ProgrammePage']>()
  const [search,query]=useState<{q:string;after?:string}>({q:''})
  const [reload,refresh]=useState(0)
  const [editor,setEditor]=useState<Schema['ProgrammeView']|'new'>()
  const [model,change]=useState<Model>({})
  const [record,setRecord]=useState<Schema['ProgrammeView']>()
  const [history,setHistory]=useState<(number|string)[]>([])
  const [historical,setHistorical]=useState(false)
  const [institution,setInstitution]=useState('')
  const [matches,setMatches]=useState<Schema['InstitutionPage']>()
  const [institutionQuery,setInstitutionQuery]=useState('')
  const [departments,setDepartments]=useState<Schema['DepartmentView'][]>([])
  const [department,setDepartment]=useState('')
  const [busy,wait]=useState(false)
  const [notice,say]=useState('')

  useEffect(()=>{
    const controller=new AbortController()
    const signal=controller.signal
    Promise.all([
      api.GET('/v1/admissions/admin/access',{signal}),
      api.GET('/v1/admissions/admin/programmes',{signal,params:{query:search}})
    ]).then(([access,list])=>{
      if(signal.aborted) return
      setRights(access.data)
      fail(access.data && list.data ? 0 : access.data ? list.response.status : access.response.status)
      setResults(list.data)
    }).catch(()=>{if(!signal.aborted) fail(503)})
    return ()=>controller.abort()
  },[reload,search])

  async function protectedHeaders() {
    const {data}=await api.GET('/v1/auth/csrf')
    if(!data) throw Error()
    return {'X-CSRF':data.token}
  }
  function begin() {
    setEditor('new')
    change(emptyProgramme())
    setRecord(undefined)
    setHistorical(false)
    setHistory([])
    setMatches(undefined)
    setInstitution('')
    setDepartment('')
    setDepartments([])
    say('')
  }
  function open(data:Schema['ProgrammeView'], latest:boolean) {
    setEditor(data)
    change({ ...data.draft, eligibility:(data.draft.eligibility ?? []).map(rule=>({ ...rule,
      degreeValue:rule.metric==='degree' ? rule.value : null, ...(rule.metric==='degree' ? { value:null } : {}),
    })) } as unknown as Model)
    setHistorical(!latest)
    if(latest) setRecord(data)
  }
  async function load(id:string,revision?:number) {
    wait(true)
    say('')
    try {
      const result=await api.GET('/v1/admissions/admin/programmes/{id}',{params:{path:{id},query:{revision}}})
      if(!result.data) throw Error()
      open(result.data,revision==null)
      if(revision==null) {
        const list=await api.GET('/v1/admissions/admin/programmes/{id}/history',{params:{path:{id}}})
        setHistory(list.data??[])
      }
    } catch { say(t('The revision could not load.','সংস্করণ লোড করা যায়নি।')) }
    finally { wait(false) }
  }
  async function findInstitutions(term:string,after?:string) {
    wait(true)
    say('')
    try {
      const result=await api.GET('/v1/catalogue/institutions',{params:{query:{q:term,after}}})
      if(!result.data) throw Error()
      setInstitutionQuery(term)
      setMatches(result.data)
    } catch { say(t('Institution search failed.','প্রতিষ্ঠান অনুসন্ধান ব্যর্থ হয়েছে।')) }
    finally {wait(false)}
  }
  async function selectInstitution(id:string) {
    setInstitution(id)
    setDepartments([])
    setDepartment('')
    wait(true)
    try {
      const result=await api.GET('/v1/admissions/admin/departments',{params:{query:{institution:id}}})
      if(!result.data) throw Error()
      setDepartments(result.data)
    } catch { say(t('Departments could not load.','বিভাগ লোড করা যায়নি।')) }
    finally {wait(false)}
  }
  async function addDepartment(name:string) {
    wait(true)
    say('')
    try {
      const headers=await protectedHeaders()
      const {data,response}=await api.POST('/v1/admissions/admin/departments',{headers,body:{institutionId:institution,name}})
      if(!data) {
        say(response.status===409?t('A matching department already exists.','একই বিভাগ ইতিমধ্যে আছে।'):
          t('Check the name and institution.','নাম ও প্রতিষ্ঠান যাচাই করুন।'))
        return
      }
      setDepartments(rows=>[...rows,data])
      setDepartment(data.id)
      say(t('Department added.','বিভাগ যোগ হয়েছে।'))
    } catch {say(t('Department creation failed.','বিভাগ তৈরি ব্যর্থ হয়েছে।'))}
    finally {wait(false)}
  }
  async function save(action:string) {
    if(!editor || busy || historical) return
    const current=editor==='new'?null:editor
    const departmentId=current?.programme.department.id ?? department
    if(!departmentId) { say(t('Choose an institution and department.','প্রতিষ্ঠান ও বিভাগ বেছে নিন।')); return }
    if(action!=='draft' && !window.confirm(action==='archive'
      ? t('Archive this programme?','প্রোগ্রাম আর্কাইভ করবেন?')
      : t('Publish this revision?','সংস্করণ প্রকাশ করবেন?'))) return
    wait(true)
    say('')
    try {
      const headers=await protectedHeaders()
      const body={departmentId,expectedRevision:current?.programme.revision??0,action,draft:toDraft(model)}
      const result=current
        ? await api.PUT('/v1/admissions/admin/programmes/{id}',{headers,body,params:{path:{id:current.programme.id}}})
        : await api.POST('/v1/admissions/admin/programmes',{headers,body})
      if(!result.data) {
        say(result.error?.title || (result.response.status===403
          ? t('Publisher permissions are required.','প্রকাশকের অনুমতি প্রয়োজন।')
          : t('Check the programme fields and retry.','তথ্য যাচাই করে আবার চেষ্টা করুন।')))
        return
      }
      open(result.data,true)
      setHistory(previous=>[result.data.programme.revision,...previous].slice(0,25))
      say(t('Revision saved.','সংস্করণ সংরক্ষিত হয়েছে।'))
      refresh(n=>n+1)
    } catch {say(t('The revision could not save.','সংস্করণ সংরক্ষণ করা যায়নি।'))}
    finally {wait(false)}
  }

  const heading=t('Programme editor','প্রোগ্রাম সম্পাদক')
  return <main className="catalogue programme wrap cat-admin">
    <title>{heading+' | LogicMaple'}</title>
    <nav className="cat-nav" aria-label={t('Administration navigation','প্রশাসন নেভিগেশন')}><Brand/>
      <a href="/admin">{t('Administration','প্রশাসন')}</a>
      <a href="/admin/directory/institutions">{t('University editor','বিশ্ববিদ্যালয় সম্পাদক')}</a>
    </nav>
    <h1>{heading}</h1>
    <a href="/admin/admissions/equivalences">{bn ? 'গ্রেড সমতা' : 'Grade equivalences'}</a>
    <a href="/admin/admissions/scholarships">{bn ? 'বৃত্তি' : 'Scholarships'}</a>
    <a href="/admin/admissions/deadlines">{bn ? 'সময়সীমা' : 'Deadlines'}</a>
    <a href="/admin/admissions/costs">{bn ? 'নির্দেশিকা ও মুদ্রা' : 'Guides and rates'}</a>
    {rights && reportedId && <button disabled={busy} onClick={() => void load(reportedId)}>{
      t('Open reported programme', 'প্রতিবেদনে উল্লেখিত প্রোগ্রাম খুলুন')
    }</button>}
    {failure!==0 ? <div role="alert">
      {failure===403 || failure===401 ? t('Admissions staff access and MFA are required.','ভর্তি কর্মীর অনুমতি ও MFA প্রয়োজন।')
        : <button onClick={()=>refresh(n=>n+1)}>{t('Retry catalogue','আবার চেষ্টা করুন')}</button>}
    </div> : !rights ? <p role="status">{t('Loading programmes…','প্রোগ্রাম লোড হচ্ছে…')}</p> : <>
      <form className="cat-search" onSubmit={e=>{e.preventDefault();query({q:String(new FormData(e.currentTarget).get('q')??'')})}}>
        <label>{t('Find a programme','প্রোগ্রাম খুঁজুন')}<input type="search" name="q" maxLength={120}/></label>
        <button disabled={busy}>{t('Search','খুঁজুন')}</button>
        <button type="button" disabled={busy} onClick={begin}>{t('New programme','নতুন প্রোগ্রাম')}</button>
      </form>
      {!results?.items.length && <p>{t('No programmes on this page.','এই পাতায় কোনো প্রোগ্রাম নেই।')}</p>}
      <ul className="cat-list">{results?.items.map(row=><li key={row.id}>
        <span>{row.title} <small>· {row.department.name}</small></span>
        <small>{row.archived?t('Archived','আর্কাইভকৃত'):row.publishedRevision!=null?t('Published','প্রকাশিত'):t('Draft','খসড়া')}</small>
        <button disabled={busy} onClick={()=>load(row.id)}>{t('Open','খুলুন')}</button>
      </li>)}</ul>
      {search.after && <button disabled={busy} onClick={()=>query({q:search.q})}>{t('First page','প্রথম পৃষ্ঠা')}</button>}
      {results?.next && <button disabled={busy} onClick={()=>query({...search,after:results.next??undefined})}>{t('Next page','পরের পৃষ্ঠা')}</button>}
      <p role="status">{busy?t('Working…','অপেক্ষা করুন…'):notice}</p>
      {editor==='new' && <section>
        <h2>{t('Institution and department','প্রতিষ্ঠান ও বিভাগ')}</h2>
        <form className="cat-search" onSubmit={e=>{e.preventDefault();void findInstitutions(String(new FormData(e.currentTarget).get('institutionQuery')??''))}}>
          <label>{t('Verified institution name','যাচাইকৃত প্রতিষ্ঠানের নাম')}<input name="institutionQuery" type="search" maxLength={120}/></label>
          <button disabled={busy}>{t('Find institutions','প্রতিষ্ঠান খুঁজুন')}</button>
        </form>
        {matches && <>
          {matches.items.length===0 && <p>{t('No verified institutions matched.','কোনো যাচাইকৃত প্রতিষ্ঠান মেলেনি।')}</p>}
          <ul>{matches.items.map(item=><li key={item.id}>
            <button disabled={busy} aria-pressed={institution===item.id} onClick={()=>selectInstitution(item.id)}>
              {pickName(item.facts.names,language)} · {item.destinationCode}
            </button>
          </li>)}</ul>
          {matches.next && <button disabled={busy} onClick={()=>findInstitutions(institutionQuery,matches.next??undefined)}>{t('More institutions','আরও প্রতিষ্ঠান')}</button>}
        </>}
        {institution && <>
          <label>{t('Department','বিভাগ')}<select value={department} onChange={e=>setDepartment(e.target.value)}>
            <option value="">{t('Select a department','বিভাগ বেছে নিন')}</option>
            {departments.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>
          <form className="cat-search" onSubmit={e=>{e.preventDefault();void addDepartment(String(new FormData(e.currentTarget).get('department')??''))}}>
            <label>{t('New department name','নতুন বিভাগের নাম')}<input name="department" required maxLength={200}/></label>
            <button disabled={busy}>{t('Add department','বিভাগ যোগ করুন')}</button>
          </form>
        </>}
      </section>}
      {editor && <>
        {record && <div className="cat-nav">
          <label>{t('Revision history','সংস্করণের ইতিহাস')}<select disabled={busy} value={historical?String(editor==='new'?'':editor.programme.revision):''}
            onChange={e=>load(record.programme.id,e.target.value?Number(e.target.value):undefined)}>
            <option value="">{t('Latest revision','সর্বশেষ সংস্করণ')}</option>
            {history.map(revision=><option key={revision}>{revision}</option>)}
          </select></label>
          {!record.programme.archived && record.programme.publishedRevision!=null &&
            <a href={'/programmes/'+record.programme.id}>{t('Public programme','প্রকাশিত প্রোগ্রাম')}</a>}
        </div>}
        <form className="cat-edit" onSubmit={e=>{
          e.preventDefault()
          const submitter=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
          void save(submitter?.value || 'draft')
        }}>
          <h2>{editor==='new'?t('New programme','নতুন প্রোগ্রাম'):editor.programme.title}</h2>
          {historical && <p>{t('Historical revision','পুরোনো সংস্করণ')}</p>}
          <fieldset disabled={historical||busy}><legend>{t('Programme records','প্রোগ্রামের তথ্য')}</legend>
            <Fields schema={programmeFields(model,bn)} model={model} onChange={change} bn={bn}/>
          </fieldset>
          <div className="cat-buttons">
            {!historical && <button value="draft" disabled={busy}>{t('Save draft','খসড়া সংরক্ষণ')}</button>}
            {!historical && rights.publish && <>
              <button value="publish" disabled={busy}>{t('Publish revision','সংস্করণ প্রকাশ করুন')}</button>
              {record && !record.programme.archived && <button type="button" disabled={busy} onClick={()=>save('archive')}>{t('Archive','আর্কাইভ করুন')}</button>}
            </>}
            <button type="button" disabled={busy} onClick={()=>setEditor(undefined)}>{t('Close','বন্ধ করুন')}</button>
          </div>
        </form>
        {editor!=='new' && <RuleSimulator key={`${editor.programme.id}:${editor.programme.revision}`} programme={editor} bn={bn}/>}
      </>}
    </>}
  </main>
}
