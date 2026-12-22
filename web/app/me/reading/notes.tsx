'use client'
import {useEffect,useRef,useState} from 'react'
import {locate,paint,selection} from './anchors'
import {Offline,Sync} from './shared'
import {useText} from './helpers'
import {useLibrary,type Item} from './use-library'

type Mark=Item['marks'][number]
export function Notes({title}:{title:string}){
  const sync=useLibrary(title)
  const t=useText()
  if(!sync.state)return sync.status===503?<a href="/me/reading">{t('Reading library unavailable','পাঠাগার অনুপলব্ধ')}</a>:null
  const path=location.pathname+(location.pathname.startsWith('/countries/')?'?chapter='+new URLSearchParams(location.search).get('chapter'):'')
  const item=sync.state.library.history.find(x=>x.item.path===path)?.item
  return <div className="personal notes">
    <a href="/me/reading">{t('My reading library','আমার পাঠাগার')}</a>
    <Sync sync={sync}/>
    {item&&<Editor key={sync.state.revision} item={item} disabled={!!sync.pending||sync.busy} save={sync.save}/>}
  </div>
}
function Editor({item,disabled,save}:{item:Item;disabled:boolean;save:ReturnType<typeof useLibrary>['save']}){
  const t=useText()
  const panel=useRef<HTMLDivElement>(null)
  const [anchor,capture]=useState<ReturnType<typeof selection>>()
  const [active,edit]=useState<Mark>()
  const [note,write]=useState('')
  const [colour,choose]=useState('gold')
  const [amount,progress]=useState(Number(item.percent))
  const [collection,file]=useState(item.collection)
  const content=()=>panel.current?.closest('.folio')?.querySelector('.folio-copy')
  useEffect(()=>{
    const root=content()
    if(!root)return
    const result=paint(root,item.marks)
    const pick=()=>{
      const quote=selection(root)
      if(quote)capture(quote)
    }
    document.addEventListener('selectionchange',pick)
    if(location.hash==='#resume'&&Number(item.percent)>0){
      const y=root.getBoundingClientRect().top+scrollY+root.clientHeight*Number(item.percent)/100
      window.scrollTo({top:Math.max(0,y-100)})
      history.replaceState(history.state,'',location.pathname+location.search)
    }
    return ()=>{result.clear();document.removeEventListener('selectionchange',pick)}
  },[item])
  function submit(marks=item.marks,percent=amount,folder=collection){
    save('save',{...item,collection:folder.trim(),percent,marks})
  }
  function add(){
    const selected=anchor??active
    if(!selected)return
    const mark={...selected,id:active?.id??crypto.randomUUID(),note,colour}
    submit([...item.marks.filter(m=>m.id!==mark.id),mark])
  }
  return <div ref={panel}>
    <fieldset disabled={disabled}><legend>{t('Reading progress','পড়ার অগ্রগতি')} · {amount}%</legend>
      <input aria-label={t('Percent read','শতাংশ পড়া')} type="range" min="0" max="100" value={amount} onChange={e=>progress(Number(e.target.value))}/>
      <label>{t('Bookmark collection','বুকমার্ক সংগ্রহ')}<input maxLength={60} value={collection} onChange={e=>file(e.target.value)}/></label>
      <button onClick={()=>submit(item.marks,amount,collection.trim()||t('Saved','সংরক্ষিত'))}>{t('Bookmark','বুকমার্ক')}</button>
      {item.collection&&<button onClick={()=>submit(item.marks,amount,'')}>{t('Unbookmark','বুকমার্ক সরান')}</button>}
      <button onClick={()=>submit()}>{t('Save progress','অগ্রগতি রাখুন')}</button>
      <button onClick={()=>submit(item.marks,100)}>{t('Mark complete','সম্পূর্ণ করুন')}</button>
      <Offline path={item.path}/>
    </fieldset>
    <fieldset disabled={disabled}><legend>{t('Highlights and notes','দাগ ও নোট')}</legend>
      <p>{t('Select up to 500 characters in the text above.','উপরের লেখা থেকে ৫০০ অক্ষর পর্যন্ত নির্বাচন করুন।')}</p>
      {(anchor||active)&&<blockquote>{(anchor??active)?.quote}</blockquote>}
      <label>{t('Highlight colour','রং')}<select value={colour} onChange={e=>choose(e.target.value)}>
        <option value="gold">{t('Gold','সোনালি')}</option><option value="blue">{t('Blue','নীল')}</option><option value="coral">{t('Coral','কমলা')}</option>
      </select></label>
      <label>{t('Private note','ব্যক্তিগত নোট')}<textarea maxLength={2000} value={note} onChange={e=>write(e.target.value)}/></label>
      <button disabled={!anchor&&!active} onClick={add}>{active?t('Update note','নোট হালনাগাদ'):t('Highlight','দাগ দিন')}</button>
      {active&&<button onClick={()=>{edit(undefined);capture(undefined);write('')}}>{t('Cancel','বাতিল')}</button>}
      {item.marks.map(m=><Annotation key={m.id} mark={m} edit={()=>{edit(m);capture(undefined);choose(m.colour);write(m.note)}}
        remove={()=>submit(item.marks.filter(x=>x.id!==m.id))}/>)}
    </fieldset>
  </div>
}
function Annotation({mark,edit,remove}:{mark:Mark;edit:()=>void;remove:()=>void}){
  const t=useText()
  const ref=useRef<HTMLDivElement>(null)
  const [missing,flag]=useState(false)
  useEffect(()=>{
    const root=ref.current?.closest('.folio')?.querySelector('.folio-copy')
    if(!root)return
    const check=()=>flag(!locate(root,mark))
    const observer=new MutationObserver(check)
    observer.observe(root,{subtree:true,characterData:true,childList:true})
    const frame=requestAnimationFrame(check)
    return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
  },[mark])
  return <div ref={ref}><blockquote>{mark.before}<mark data-colour={mark.colour}>{mark.quote}</mark>{mark.after}</blockquote>
    {missing&&<p role="status">{t('Text changed. Select a new passage to reattach this note.','লেখা বদলেছে। নতুন অংশ বেছে নোটটি যুক্ত করুন।')}</p>}
    <p>{mark.note}</p><button onClick={edit}>{t('Edit note','নোট সম্পাদনা')}</button>
    <button onClick={remove}>{t('Delete note','নোট মুছুন')}</button></div>
}
