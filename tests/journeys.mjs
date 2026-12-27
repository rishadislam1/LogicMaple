// Runs every browser journey against one production build. `node tests/journeys.mjs [name ...]` runs a subset.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {videoFixture} from './video-fixture.mjs'

// port: the address the script expects. own: the script starts its own server or needs none.
const suites=[
  ['home',{port:3000}],['navigation',{port:3000,env:'NAV'}],['csv-demo',{port:3000,env:'DEMO'}],['store',{port:3000,env:'STORE'}],
  ['studio',{port:3000,env:'STUDIO'}],['quotes',{port:3000,env:'QUOTE'}],['workspace',{port:3000,env:'WORKSPACE'}],['billing',{port:3000,env:'BILLING'}],
  ['operations',{port:3000,env:'OPERATIONS'}],['performance',{port:3000,env:'PERFORMANCE'}],
  ['discovery',{port:3000,env:'DISCOVERY',server:{PROGRAMME_API_ORIGIN:'http://127.0.0.1:3199',PUBLIC_SITE_ORIGIN:'https://example.test'}}],
  ['article-ssr',{own:true}],['tutorial-ssr',{own:true}],['reader',{own:true}],['reader-lock',{own:true}],['video-privacy',{own:true}],
  ['reading',{port:3027}],['tutorials',{port:3027}],['hub',{port:3030}],['video',{port:3031}],['academy',{port:3032}],['learning',{port:3033}],
  ['exams',{port:3033}],['retail',{port:3033}],['community',{port:3037}],['site40',{port:3037,cwd:'tests'}],['communication',{port:3038}],
  ['tools39',{port:3039}],['audit',{port:3000,env:'AUDIT'}],
]
const chosen=process.argv.slice(2)
const work=mkdtempSync(join(tmpdir(),'lm-journeys-'))
const media=videoFixture(work)

async function start(port,env){
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--port',String(port)],{cwd:'web',env:{...process.env,...env},stdio:'ignore'})
  for(let attempt=0;attempt<120;attempt++){
    try{await fetch(`http://127.0.0.1:${port}/about`);return server}catch{await new Promise(r=>setTimeout(r,500))}
    if(server.exitCode!==null)break
  }
  server.kill()
  throw Error(`no site on port ${port}`)
}
async function stop(server){
  if(server.exitCode===null){server.kill();await once(server,'exit')}
}

const failed=[]
try{
  for(const [name,{port,env,server:settings,own,cwd}] of suites){
    if(chosen.length&&!chosen.includes(name))continue
    let site
    const started=Date.now()
    let output=''
    try{
      if(!own){
        // A server already on the port would be tested instead of this build.
        if(await fetch(`http://127.0.0.1:${port}/`).then(()=>true,()=>false))throw Error(`port ${port} is already in use`)
        site=await start(port,settings??{})
      }
      const child=spawn(process.execPath,[cwd?`${name}.mjs`:`tests/${name}.mjs`],{cwd:cwd??'.',env:{...process.env,VIDEO_TEST_OUTPUT:media.bundle,HUB_TEST_VIDEO:media.clip,
        ...(env?{[env+'_BASE']:`http://127.0.0.1:${port}`}:{})}})
      child.stdout.on('data',d=>output+=d)
      child.stderr.on('data',d=>output+=d)
      const timer=setTimeout(()=>child.kill(),600_000)
      const [code]=await once(child,'close')
      clearTimeout(timer)
      if(code!==0)throw Error(`exit ${code}`)
      console.log(`pass ${name} ${Math.round((Date.now()-started)/1000)}s`)
    }catch(error){
      failed.push(name)
      console.log(`FAIL ${name}: ${error.message}\n${output.split('\n').filter(line=>!/^\s+at /.test(line)).join('\n').slice(0,1500)}`)
    }finally{if(site)await stop(site)}
  }
}finally{rmSync(work,{recursive:true,force:true})}
console.log(failed.length?`Failed: ${failed.join(', ')}`:'All journeys passed')
process.exitCode=failed.length?1:0
