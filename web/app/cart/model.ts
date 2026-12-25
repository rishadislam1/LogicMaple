import type {Schema} from '../articles/model'

export const money=(currency:string,n:number|string)=>currency+' '+Number(n).toFixed(2)
export const key='lm-retail-cart-v1'
export function cart():Schema['ProductRef'][]{
  const items=JSON.parse(sessionStorage.getItem(key)??'[]')
  if(!Array.isArray(items)||items.length>30||items.some(i=>!i||typeof i.id!=='string'||![1,2,3].includes(i.kind)))throw Error()
  return items
}
