import type {Schema} from '../../articles/model'
type Mark=Schema['ReadingMark']

export function selection(root:Element){
  const selected=window.getSelection()
  if(!selected?.rangeCount)return
  const range=selected.getRangeAt(0)
  if(!root.contains(range.commonAncestorContainer))return
  const quote=range.toString()
  if(!quote.trim()||quote.length>500)return
  const prefix=document.createRange()
  prefix.selectNodeContents(root)
  prefix.setEnd(range.startContainer,range.startOffset)
  const start=prefix.toString().length
  const text=root.textContent??''
  return {quote,before:text.slice(Math.max(0,start-40),start),after:text.slice(start+quote.length,start+quote.length+40)}
}

// Match the quote with its surrounding text. Never move an ambiguous note silently.
export function locate(root:Element,mark:Mark){
  const text=root.textContent??''
  const anchor=mark.before+mark.quote+mark.after
  let start=text.indexOf(anchor)
  if(start>=0&&start===text.lastIndexOf(anchor))start+=mark.before.length
  else{
    start=text.indexOf(mark.quote)
    if(start<0||start!==text.lastIndexOf(mark.quote))return
  }
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const range=document.createRange()
  let offset=0
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const end=offset+(node.textContent?.length??0)
    if(start>=offset&&start<end)range.setStart(node,start-offset)
    if(start+mark.quote.length<=end){
      range.setEnd(node,start+mark.quote.length-offset)
      return range
    }
    offset=end
  }
}

export function paint(root:Element,marks:Mark[]){
  const missing=new Set<string>()
  const ranges=new Map<string,Range[]>()
  for(const mark of marks){
    const range=locate(root,mark)
    if(!range){missing.add(mark.id);continue}
    const group=ranges.get(mark.colour)??[]
    group.push(range)
    ranges.set(mark.colour,group)
  }
  if(typeof Highlight!=='undefined'&&CSS.highlights)
    for(const [colour,items] of ranges)CSS.highlights.set('lm-'+colour,new Highlight(...items))
  return {missing,clear:()=>{for(const colour of ranges.keys())CSS.highlights?.delete('lm-'+colour)}}
}
