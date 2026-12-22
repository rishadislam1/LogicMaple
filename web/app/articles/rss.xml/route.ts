import {index} from '../server'
import {href} from '../model'

function escapeXml(s:string){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
export async function GET(request:Request){
  const data=await index('','',0)
  if(!data)return new Response('Feed unavailable',{status:503})
  const site=new URL(process.env.PUBLIC_SITE_ORIGIN||request.url).origin
  const items=data.items.map(a=>'<item><title>'+escapeXml(a.title)+'</title><description>'+escapeXml(a.summary)+
    '</description><link>'+escapeXml(site+href(a))+'</link><guid isPermaLink="false">'+a.id+'</guid><pubDate>'+
    new Date(a.release!).toUTCString()+'</pubDate></item>').join('')
  return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>LogicMaple</title><link>'+
    escapeXml(site)+'/articles</link><description>Free articles</description>'+items+'</channel></rss>',
    {headers:{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'no-store'}})
}
