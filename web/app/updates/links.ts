const id='[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const open=new RegExp('^/(articles/(en|bn)/[^/?#\\s]+|tutorials/'+id+'(/'+id+')?|videos/watch/'+id+'|courses/(bundle/)?'+id+'|(programmes|scholarships)/'+id+')$')

// Only listed public pages can be shared. Query strings, fragments and account pages are refused.
export function whatsapp(origin:string,path:string,title:string){
  return origin&&open.test(path)?'https://wa.me/?text='+encodeURIComponent(title.slice(0,200)+'\n'+origin+path):undefined
}
