import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {id,idFor,book} from './tutorial-fixture.mjs'

const fixture=createServer((req,res)=>{
  res.setHeader('Content-Type','application/json')
  if(req.url==='/v1/tutorials/'+id)return res.end(JSON.stringify({book,id,revision:0}))
  if(req.url.startsWith('/v1/tutorials?'))return res.end(JSON.stringify({items:[{...book,id}],more:false}))
  res.writeHead(404).end()
})
fixture.listen(0,'127.0.0.1')
await once(fixture,'listening')
const base='http://127.0.0.1:3028/tutorials'
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3028'],
  {cwd:'web',stdio:'inherit',env:{...process.env,PROGRAMME_API_ORIGIN:'http://127.0.0.1:'+fixture.address().port}})
try{
  for(let i=0;i<40;i++){
    if(server.exitCode!==null)throw Error('Next stopped')
    try{await fetch(base);break}catch{await new Promise(r=>setTimeout(r,250))}
  }
  const html=async path=>(await (await fetch(base+path)).text()).replace(/<script[^>]*>[\s\S]*?<\/script>/g,'')
  assert.ok((await html('')).includes(book.title))
  assert.ok((await html('/'+id+'/'+idFor(10))).includes('Observe a row'))
  assert.ok(!(await html('/'+id+'/'+idFor(999))).includes('Observe a row'))
  console.log('SSR library, deep link and missing page passed')
}finally{
  server.kill()
  fixture.closeAllConnections()
  fixture.close()
}
