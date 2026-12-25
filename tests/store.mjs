import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.STORE_BASE??'http://127.0.0.1:3000'
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const card={id:'11111111-1111-4111-8111-111111111111',slug:'csv-cleanup',title:'CSV Cleanup',summary:'Cleans CSV files.',priceBdt:500,category:'Data',useCase:'Contacts',systems:['Windows','Linux'],formats:['csv'],revision:3,state:'published'}
const product={title:card.title,summary:card.summary,category:'Data',useCase:'Contacts',systems:card.systems,formats:['csv'],priceBdt:500,compatibility:'.NET 10',prerequisites:'.NET 10 runtime',permissions:'Reads one file',licence:'One-time',updates:'Version 1',supportMonths:12,demoInput:'a,a',demoOutput:'a',version:'1.0.0',changes:'First release',screenshots:[png],tutorials:[]}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],asked=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/v1/**',route=>{
      const url=new URL(route.request().url()),path=url.pathname.slice(7)
      const json=value=>route.fulfill({json:value})
      if(path==='/automation'){asked.push(url.search);return json({items:url.searchParams.get('os')==='macOS'?[]:[card],more:false})}
      if(path==='/automation/products/csv-cleanup')return json({card,product,history:[{version:'1.0.0',changes:'First release',published:'2026-12-25T00:00:00Z'}]})
      if(path==='/automation/admin')return json({items:[card],more:false})
      return route.fulfill({status:path.startsWith('/licensing/offers')?200:401,json:path.startsWith('/licensing/offers')?[]:{}})
    })
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    // A deep link restores the filters.
    await page.goto(base+'/store/tools?os=Linux&format=csv&min=100',{waitUntil:'networkidle'})
    assert.equal(await page.locator('select[name=os]').inputValue(),'Linux')
    assert(asked.some(q=>q.includes('os=Linux')&&q.includes('min=100')))
    await page.getByText('CSV Cleanup',{exact:true}).first().waitFor()
    await axe()
    await page.goto(base+'/store/tools?os=macOS',{waitUntil:'networkidle'})
    await page.getByText('No published tools match this selection.').waitFor()

    await page.goto(base+'/store/tools/csv-cleanup',{waitUntil:'networkidle'})
    await page.getByLabel('Check your system').selectOption('macOS')
    await page.getByText('Unsupported operating system').waitFor()
    await axe()

    await page.goto(base+'/admin/tools',{waitUntil:'networkidle'})
    await page.getByRole('button',{name:/CSV Cleanup/}).waitFor()
    await axe()
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('Tool catalogue passed at 360, 768 and 1440 px')
}finally{await browser.close()}
