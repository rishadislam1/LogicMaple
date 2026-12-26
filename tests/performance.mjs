// Records a mobile baseline and fails when a budget in docs/performance.md is exceeded.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const base=process.env.PERFORMANCE_BASE??'http://127.0.0.1:3000'
const budget={lcp:4000,cls:0.1,script:450,total:900}
const browser=await chromium.launch({channel:'chrome'})
const rows=[]
try{
  for(const path of ['/','/courses','/articles','/store/tools','/cart','/checkout']){
    const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true})
    const page=await context.newPage()
    await page.route('**/api/v1/**',r=>r.fulfill({status:401,json:{}}))
    await page.route('**/hubs/**',r=>r.abort())
    const session=await context.newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1_600_000/8,uploadThroughput:750_000/8})
    await session.send('Emulation.setCPUThrottlingRate',{rate:4})
    const bytes={script:0,total:0},types=new Map()
    session.on('Network.responseReceived',e=>types.set(e.requestId,e.type))
    session.on('Network.loadingFinished',e=>{bytes.total+=e.encodedDataLength;if(types.get(e.requestId)==='Script')bytes.script+=e.encodedDataLength})
    await page.addInitScript(()=>{
      window.vitals={lcp:0,cls:0}
      new PerformanceObserver(l=>{for(const e of l.getEntries())window.vitals.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})
      new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.vitals.cls+=e.value}).observe({type:'layout-shift',buffered:true})
    })
    await page.goto(base+path,{waitUntil:'networkidle'})
    const v=await page.evaluate(()=>window.vitals)
    rows.push({path,lcp:Math.round(v.lcp),cls:Number(v.cls.toFixed(3)),script:Math.round(bytes.script/1024),total:Math.round(bytes.total/1024)})
    await context.close()
  }
}finally{await browser.close()}
console.table(rows)
for(const row of rows)for(const [key,limit] of Object.entries(budget))assert(row[key]<=limit,`${row.path} ${key} ${row[key]} > ${limit}`)
