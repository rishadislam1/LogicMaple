import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.STORE_BASE??'http://127.0.0.1:3000'
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const card={id:'11111111-1111-4111-8111-111111111111',slug:'csv-cleanup',title:'CSV Cleanup',summary:'Cleans CSV files.',priceBdt:500,category:'Data',useCase:'Contacts',systems:['Windows','Linux'],formats:['csv'],revision:3,state:'published'}
const product={title:card.title,summary:card.summary,category:'Data',useCase:'Contacts',systems:card.systems,formats:['csv'],priceBdt:500,compatibility:'.NET 10',prerequisites:'.NET 10 runtime',permissions:'Reads one file',licence:'One-time',updates:'Version 1',supportMonths:12,demoInput:'a,a',demoOutput:'a',version:'1.0.0',changes:'First release',screenshots:[png],tutorials:[]}
const variant={offer:{id:'22222222-2222-4222-8222-222222222222',tool:card.id,title:'CSV Cleanup, two seats',seats:2,priceBdt:700,courses:[],active:true,revision:1},tool:card.slug,toolTitle:card.title,edition:3,toolPrice:500}
const licence={id:'33333333-3333-4333-8333-333333333333',order:card.id,member:card.id,tool:card.id,title:card.title,seats:2,active:true,state:'active',devices:[{id:card.id,name:'Office laptop',activated:'2026-12-25T00:00:00Z'}],history:[{action:'purchase',detail:'INV-1',created:'2026-12-25T00:00:00Z'}]}
const build={id:'44444444-4444-4444-8444-444444444444',tool:card.id,version:'1.0.0',changes:'First release',guide:'Unzip and run.',fileName:'csv-cleanup-1.0.0.zip',size:2048,sha256:'a'.repeat(64),state:'released',reason:'Checked',created:'2026-12-25T00:00:00Z',released:'2026-12-25T00:00:00Z'}
const owned={licence:licence.id,tool:card.id,title:card.title,slug:card.slug,active:true,state:'active',purchased:'2026-12-25T00:00:00Z',updatesUntil:'2027-12-25T00:00:00Z',seats:2,devices:1,builds:[{...build,eligible:true,withdrawn:false},{...build,id:card.id,version:'0.9.0',eligible:false,withdrawn:true}]}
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
      if(path==='/licensing/offers'||path==='/licensing/admin/offers')return json([variant])
      if(path==='/licensing/mine'||path==='/licensing/admin')return json([licence])
      if(path==='/licensing/codes')return json({code:'0123456789ABCDEF',expires:'2026-12-25T00:10:00Z'})
      if(path==='/downloads/library')return json([owned])
      if(path==='/downloads/links')return json({url:'/api/v1/downloads/file?ticket=test',expires:'2026-12-25T00:05:00Z'})
      if(path==='/downloads/admin/'+card.id)return json([build])
      if(path==='/me/support')return json({id:card.id,version:1,subject:'x',status:'open',messages:[]})
      if(path==='/auth/csrf')return json({token:'test'})
      if(path==='/courses')return json([])
      return route.fulfill({status:401,json:{}})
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

    await page.getByRole('button',{name:'Add to cart'}).click()
    await page.getByRole('link',{name:/Open the cart/}).click()
    await page.getByText('CSV Cleanup, two seats').first().waitFor()

    await page.goto(base+'/me/licences',{waitUntil:'networkidle'})
    await page.getByRole('button',{name:'New activation code'}).click()
    await page.getByText('0123456789ABCDEF').waitFor()
    await axe()

    await page.goto(base+'/admin/licences',{waitUntil:'networkidle'})
    await page.getByText('CSV Cleanup · active · 1/2').waitFor()
    await axe()

    await page.goto(base+'/me/purchases/tools',{waitUntil:'networkidle'})
    await page.getByRole('button',{name:'Prepare download'}).click()
    assert.equal(await page.getByRole('link',{name:/Download now/}).getAttribute('href'),'/api/v1/downloads/file?ticket=test')
    await page.getByText('Get support for this tool').click()
    await page.getByLabel('Subject').fill('Export')
    await page.getByLabel('What happened?').fill('It stopped.')
    await page.getByRole('button',{name:'Open ticket'}).click()
    await page.getByText(/Ticket opened/).waitFor()
    await axe()

    await page.goto(base+'/admin/tools/builds',{waitUntil:'networkidle'})
    await page.getByRole('combobox').selectOption(card.id)
    await page.getByRole('button',{name:'Notify covered members'}).waitFor()
    await axe()

    await page.goto(base+'/admin/tools',{waitUntil:'networkidle'})
    await page.getByRole('button',{name:/CSV Cleanup/}).waitFor()
    await axe()
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('Tool catalogue passed at 360, 768 and 1440 px')
}finally{await browser.close()}
