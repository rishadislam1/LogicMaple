import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.OPERATIONS_BASE??'http://127.0.0.1:3000'
const id='11111111-1111-4111-8111-111111111111',at='2026-12-26T10:00:00Z'
const report={from:'2026-11-27',to:'2026-12-26',areas:[{area:'sales',link:'/admin/commerce'},{area:'studio-money',link:'/admin/studio/finance'},{area:'search-gaps',link:null}],
  rows:[{area:'sales',metric:'net-sales',detail:'BDT',value:96.05},{area:'search-gaps',metric:'searches-without-results',detail:'marine archaeology',value:2}]}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],writes=[]
    let denied=false,requests=[{id,member:id,email:'student@example.test',kind:'export',state:'open',created:at,resolved:null,note:null}]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/hubs/**',route=>route.abort())
    await page.route('**/api/v1/**',route=>{
      const request=route.request(),url=new URL(request.url()),path=url.pathname.slice(7),method=request.method()
      const json=(value,status=200)=>route.fulfill({status,json:value})
      if(path==='/auth/csrf')return json({token:'test'})
      if(denied)return json({},403)
      if(method==='POST'){writes.push([path,request.postDataJSON()]);requests=[];return route.fulfill({status:204})}
      if(path==='/operations/report')return json(report)
      if(path==='/operations/admin/requests'||path==='/operations/requests/mine')return json(requests)
      if(path==='/operations/admin/system')return json([{name:'database',value:'reachable'},{name:'backups',value:'no backup job in this application'}])
      if(path==='/operations/admin/exports')return json([{member:id,action:'export:sales:2026-11-27:2026-12-26',at}])
      return json({},404)
    })
    const check=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    const open=async path=>page.goto(base+path,{waitUntil:'networkidle'})

    await open('/admin/operations/analytics')
    await page.getByRole('cell',{name:'96.05'}).waitFor()
    await page.getByText('Nothing recorded for this range.').waitFor()
    assert.equal(await page.getByRole('link',{name:'Export CSV: Sales'}).getAttribute('href'),'/api/v1/operations/export?area=sales&from=2026-11-27&to=2026-12-26')
    await check()
    await open('/admin/operations/search')
    await page.getByRole('cell',{name:'marine archaeology'}).waitFor()
    await check()
    await open('/admin/operations/privacy')
    await page.getByLabel('What was done').fill('Sent the copy.')
    await check()
    await page.getByRole('button',{name:'Mark completed'}).click()
    await page.getByText('No requests.').waitFor()
    assert.deepEqual(writes[0],['/operations/admin/requests/'+id,{state:'completed',note:'Sent the copy.'}])
    await open('/admin/operations/health')
    await page.getByRole('cell',{name:'reachable',exact:true}).waitFor()
    await check()
    await open('/admin/operations/audit-exports')
    await page.getByRole('cell',{name:/export:sales/}).waitFor()
    await check()
    await open('/me/settings/privacy')
    await Promise.all([page.waitForResponse(r=>r.request().method()==='POST'),page.getByRole('button',{name:'Request a copy'}).click()])
    await page.getByText('No requests yet.').waitFor()
    assert.deepEqual(writes[1],['/operations/requests',{kind:'export'}])
    await check()
    assert.equal(await page.getByRole('link',{name:'Download my data'}).getAttribute('href'),'/api/v1/privacy/export')
    const erase=page.getByRole('button',{name:'Delete my account'})
    assert.equal(await erase.isDisabled(),true)
    await page.getByLabel('Password').fill('synthetic test passphrase')
    await page.getByLabel('Type DELETE to confirm').fill('DELETE')
    await erase.click()
    await page.getByText('Your account has been deleted.').waitFor()
    assert.deepEqual(writes[2],['/privacy/delete',{password:'synthetic test passphrase',code:null,confirm:'DELETE'}])
    denied=true
    await open('/admin/operations/analytics')
    await page.getByRole('alert').filter({hasText:'Your role cannot open this'}).waitFor()
    await check()
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
