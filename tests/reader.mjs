import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {id,idFor,book} from './tutorial-fixture.mjs'
import {reader} from './articles.mjs'

const base='http://127.0.0.1:3029'
const url=n=>base+'/tutorials/'+id+'/'+idFor(10+n)
const calls=[]
const api=createServer((req,res)=>{
  calls.push(req.url)
  res.setHeader('Content-Type','application/json')
  if(req.url==='/v1/tutorials/'+id)return res.end(JSON.stringify({id,revision:0,book}))
  if(req.url.includes('/articles/read/en/')){
    const slug=req.url.split('/').pop()
    return res.end(JSON.stringify({...reader,edition:{...reader.edition,content:{...reader.edition.content,slug}},
      position:slug==='first'?{previous:null,next:'second',page:1,total:2}:{previous:'first',next:null,page:2,total:2}}))
  }
  if(req.url.startsWith('/v1/admissions/guides'))return res.end(JSON.stringify([{entry:{guide:{country:'DE',language:'en',
    costs:'Budget text',documents:'Checklist text',source:'https://example.test',visa:'https://example.test',exceptions:[]}}}]))
  res.writeHead(403).end()
})
api.listen(0,'127.0.0.1')
await once(api,'listening')
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','3029'],
  {cwd:'web',stdio:'inherit',env:{...process.env,PROGRAMME_API_ORIGIN:'http://127.0.0.1:'+api.address().port}})
let browser
try{
  for(let i=0;i<50;i++){
    if(server.exitCode!==null)throw Error('Next stopped')
    try{if((await fetch(url(0))).ok)break}catch{}
    await new Promise(r=>setTimeout(r,300))
  }
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const plain=await browser.newPage({javaScriptEnabled:false})
  await plain.goto(url(0))
  await plain.getByText('Observe a row').waitFor()
  await plain.locator('[data-turn="1"]').click()
  await plain.waitForURL(url(1))
  await plain.close()
  console.log('No-JS link and text passed')
  const page=await browser.newPage({hasTouch:true,viewport:{width:1440,height:950}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    window.glStats={created:0,lost:0}
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='webgl2'&&window.disableGL)return null
      const ctx=get.call(this,kind,...args)
      if(kind==='webgl2'&&ctx&&!this.dataset.counted){
        this.dataset.counted='1'
        window.glStats.created++
        this.addEventListener('webglcontextlost',()=>window.glStats.lost++)
      }
      return ctx
    }
  })
  const folio=page.locator('.folio')
  const next=page.locator('[data-turn="1"]')
  const ready=async n=>{
    await page.waitForURL(url(n))
    await folio.locator('summary').first().waitFor()
    await folio.locator('.folio-bar [role=status]').filter({hasText:'Session '+n}).waitFor()
  }
  await page.goto(url(0))
  await ready(0)
  const columns=()=>folio.locator('.folio-copy').evaluate(e=>getComputedStyle(e).columnCount)
  assert.equal(await columns(),'2')
  await page.locator('.folio input[required]').press('ArrowRight')
  assert.equal(page.url(),url(0))
  await folio.focus()
  await page.keyboard.press('ArrowRight')
  await folio.locator('canvas').waitFor()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(550)
  assert.equal(page.url(),url(0))
  assert.equal(await folio.locator('canvas').count(),0)
  const length=await page.evaluate(()=>history.length)
  await next.evaluate(a=>{a.click();a.click();a.click()})
  await ready(1)
  assert.equal(await page.evaluate(()=>history.length),length+1)
  await page.waitForFunction(()=>document.activeElement?.matches('.folio'))
  await page.goBack();await ready(0)
  await page.goForward();await ready(1)
  await folio.press('ArrowLeft');await ready(0)
  await folio.press('ArrowRight')
  await folio.locator('canvas').waitFor()
  await page.setViewportSize({width:390,height:850})
  await page.waitForTimeout(520)
  assert.equal(page.url(),url(0))
  assert.notEqual(await columns(),'2')
  await folio.evaluate(e=>e.scrollIntoView())
  const box=await folio.boundingBox()
  const y=box.y+135
  const cdp=await page.context().newCDPSession(page)
  for(const [type,x] of [['touchStart',box.x+box.width-15],['touchMove',box.x+100],['touchEnd',0]]){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]})
  }
  await ready(1)
  for(let i=0;i<3;i++){
    await folio.press('ArrowRight');await ready(2)
    await folio.press('ArrowLeft');await ready(1)
  }
  await page.waitForFunction(()=>window.glStats.created>=8&&window.glStats.created===window.glStats.lost)
  const stats=await page.evaluate(()=>window.glStats)
  console.log('Cancellation, rapid clicks, history, focus, resize, touch, keyboard and WebGL cleanup passed',stats)
  await page.emulateMedia({reducedMotion:'reduce'})
  await next.click();await ready(2)
  assert.deepEqual(await page.evaluate(()=>window.glStats),stats)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>window.disableGL=true)
  await next.click();await ready(3)
  await page.evaluate(()=>window.disableGL=false)
  await folio.locator('summary').first().click()
  const full=folio.getByRole('button',{name:'Full screen',exact:true})
  if(await full.count()){
    await full.click()
    await page.waitForFunction(()=>!!document.fullscreenElement)
    await folio.getByRole('button',{name:'Exit full screen'}).click()
    await page.waitForFunction(()=>!document.fullscreenElement)
  }
  await page.getByLabel('Page turns').uncheck()
  await folio.getByRole('combobox',{name:'Paper'}).selectOption('night')
  await folio.getByRole('combobox',{name:'Font'}).selectOption('sans')
  await folio.getByRole('combobox',{name:'Spacing'}).selectOption('wide')
  await page.getByLabel('Reading mode').check()
  await next.click();await ready(4)
  assert.equal(await folio.getAttribute('data-paper'),'night')
  assert.deepEqual(await page.evaluate(()=>window.glStats),stats)
  await page.emulateMedia({media:'print'})
  assert.equal(await next.isVisible(),false)
  await page.emulateMedia({media:'screen'})
  await page.goto(base+'/articles/en/first')
  await next.click();await page.waitForURL(base+'/articles/en/second')
  await page.goto(base+'/countries/DE/guide?chapter=costs')
  await page.getByText('Budget text').waitFor()
  await next.click()
  await page.getByText('Checklist text').waitFor()
  await page.goto(base+'/tutorials/'+idFor(999)+'/'+idFor(12))
  await page.waitForLoadState('networkidle')
  assert.equal(await page.locator('.folio,[data-turn]').count(),0)
  assert.ok(calls.some(s=>s.includes(idFor(999))))
  assert.deepEqual(errors,[])
  console.log('Reduced motion, WebGL fallback, preferences, print, series, guide and denied content passed')
}finally{
  await browser?.close()
  server.kill()
  api.closeAllConnections()
  api.close()
}
