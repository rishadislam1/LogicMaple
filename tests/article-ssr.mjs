import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {entry,reader} from './articles.mjs'

const fixture=createServer((req,res)=>{
  res.setHeader('Content-Type','application/json')
  if(req.url.includes('/read/en/'))return res.end(JSON.stringify(reader))
  if(req.url.startsWith('/v1/articles'))return res.end(JSON.stringify({items:[entry],more:false}))
  res.writeHead(404).end()
})
fixture.listen(0,'127.0.0.1')
await once(fixture,'listening')
const base='http://127.0.0.1:3026'
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3026'],
  {cwd:'web',stdio:'inherit',env:{...process.env,PROGRAMME_API_ORIGIN:'http://127.0.0.1:'+fixture.address().port,PUBLIC_SITE_ORIGIN:base}})
try{
  for(let i=0;i<60;i++){
    if(server.exitCode!==null)throw Error('Server stopped')
    try{if((await fetch(base+'/articles')).ok)break}catch{}
    await new Promise(r=>setTimeout(r,500))
  }
  const html=(await (await fetch(base+'/articles/en/first')).text()).replace(/<script[^>]*>[\s\S]*?<\/script>/g,'')
  assert.ok(html.includes('Notes &amp; evidence | LogicMaple'))
  assert.ok(html.includes('rel="canonical"'))
  assert.ok(html.includes('name="description"'))
  assert.ok(html.includes('<caption>Study plan</caption>'))
  const alias=await fetch(base+'/articles/en/old',{redirect:'manual'})
  assert.equal(alias.status,308)
  assert.ok(alias.headers.get('location').endsWith('/articles/en/first'))
  const feed=await fetch(base+'/articles/rss.xml')
  assert.match(feed.headers.get('content-type'),/application\/rss\+xml/)
  const xml=await feed.text()
  assert.ok(xml.includes('<title>Notes &amp; evidence</title>'))
  assert.ok(xml.includes('<link>'+base+'/articles/en/first</link>'))
  console.log('Server-rendered article, SEO, permanent redirect and escaped RSS passed')
}finally{
  server.kill()
  fixture.closeAllConnections()
  fixture.close()
}
