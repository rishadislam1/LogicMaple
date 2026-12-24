import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.DEMO_BASE??'http://127.0.0.1:3000'
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const bn=width===768
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const errors=[],sent=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(r.method()!=='GET')sent.push(r.url())})
    await page.route('**/api/v1/**',route=>route.fulfill({status:401,json:{}}))
    await page.goto(base+'/demo/csv-cleanup',{waitUntil:'networkidle'})

    // Nothing on the page can take a visitor's own data.
    assert.equal(await page.locator('.csv-demo :is(input[type=file],input[type=text],textarea,[contenteditable])').count(),0)
    const report=page.getByTestId('report')
    const output=page.locator('.csv-demo pre')
    if(!bn){
      // Same rows and options as the tool's sample test.
      assert.equal(await report.innerText(),'4 rows in, 3 rows out, 1 duplicates removed, 1 formulas neutralized.')
      assert.equal(await output.innerText(),'name,email,city,note\nAda Example,ada@example.test,Dhaka,"Likes quoted, commas"\nBo Sample,bo@example.test,München,"\'=HYPERLINK(""x"")"\nChi Demo,chi@example.test,ঢাকা,-42')
      await page.getByLabel('Ignore letter case').uncheck()
      assert.match(await report.innerText(),/4 rows out, 0 duplicates removed/)
      await page.getByLabel('Find duplicates by').selectOption('city')
      assert.match(await report.innerText(),/3 rows out, 1 duplicates removed/)
      await page.getByRole('checkbox',{name:'note'}).uncheck()
      assert.match(await output.innerText(),/^name,email,city\n/)
    }else assert.match(await report.innerText(),/ইনপুট সারি 4/)

    await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
    assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways at '+width)
    assert.deepEqual(sent.filter(u=>!u.includes('/api/v1/')),[])
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('CSV demo passed at 360, 768 (Bangla, dark) and 1440 px')
}finally{await browser.close()}
