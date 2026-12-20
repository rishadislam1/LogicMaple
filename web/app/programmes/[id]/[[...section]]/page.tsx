import { notFound } from 'next/navigation'
import Programmes from '../../../admissions/public'
import { tabs } from '../../../admissions/labels'
import { loadPublicProgramme } from '../../../admissions/server'

export default async function Page({params}: {params:Promise<{id:string; section?:string[]}>}) {
  const {id,section=[]}=await params
  const selected=tabs.find(([key])=>key===(section[0]??'overview'))
  if (!selected || section.length>1 || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) notFound()
  return <Programmes key={id+selected[0]} id={id} section={selected[0]} initial={await loadPublicProgramme({id})}/>
}
