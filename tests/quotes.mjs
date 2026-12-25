import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'

const base=process.env.QUOTE_BASE??'http://127.0.0.1:3000'
const id='11111111-1111-4111-8111-111111111111',old='22222222-2222-4222-8222-222222222222'
const terms={title:'Clinic booking system',deliverables:['Calendar','Reminders'],exclusions:['Hosting fees'],revisions:2,starts:'2027-01-05',delivers:'2027-03-01',
  milestones:[{title:'Design',amount:1000.1,paymentDue:'2027-01-05'},{title:'Delivery',amount:2000.2,paymentDue:'2027-03-01'}],currency:'USD',subtotal:3000.3,taxPercent:7.5,tax:225.02,total:3225.32,validUntil:'2027-01-31',zone:'Asia/Dhaka'}
const quote={id,brief:id,reference:'LM-1111111111',number:2,revision:2,state:'sent',terms,hash:'a'.repeat(64),sent:'2026-12-25T00:00:00Z',expiresAt:'2027-01-31T18:00:00Z',decided:null,clientNote:null,project:null}
const earlier={...quote,id:old,number:1,state:'superseded',hash:'b'.repeat(64),terms:{...terms,revisions:1}}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],writes=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/v1/**',route=>{
      const request=route.request(),path=new URL(request.url()).pathname.slice(7),method=request.method()
      const json=(value,status=200)=>route.fulfill({status,json:value})
      if(path==='/auth/csrf')return json({token:'test'})
      if(path==='/studio/quotes')return json([quote,earlier])
      if(path==='/admin/studio/briefs/'+id+'/quotes')return json([quote,earlier])
      if(method!=='GET'&&path.includes('/quotes/')){
        writes.push({path,body:request.postDataJSON()})
        return path.endsWith('/decision')?json({title:'This changed. Reload and try again.'},409):json({...quote,state:'draft'})
      }
      return route.fulfill({status:401,json:{}})
    })
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    await page.goto(base+'/me/projects/quotes?brief='+id,{waitUntil:'networkidle'})
    await page.getByText('USD 3225.32').waitFor()
    await page.getByLabel('Compare with').selectOption(old)
    assert.equal(await page.locator('.quote-paper').count(),2)
    await axe()
    // Nothing is sent without the explicit confirmation.
    await page.getByRole('button',{name:'Accept quote'}).click()
    assert.equal(writes.length,0)
    await page.getByRole('checkbox').check()
    await page.getByRole('button',{name:'Accept quote'}).click()
    await page.getByText('This changed. Reload and try again.').waitFor()
    assert.deepEqual([writes[0].body.action,writes[0].body.hash,writes[0].body.confirm],['accept',quote.hash,true])

    // Print keeps the chosen version and the white-background logo, without navigation or controls.
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.quote-paper:visible').count(),1)
    assert.equal(await page.getByRole('button',{name:'Accept quote'}).isVisible(),false)
    assert.equal(await page.locator('header:visible').count(),0)
    assert.equal(await page.getByRole('status').filter({hasText:'Reload'}).isVisible(),false)
    const logo=page.locator('.quote-paper img').first()
    assert.match(await logo.getAttribute('src'),/LogicMaple-3D/)
    assert(await logo.evaluate(x=>x.complete&&x.naturalWidth>0))
    if(width===768){
      const pdf=await page.pdf({format:'A4',tagged:true,preferCSSPageSize:false})
      assert.equal(pdf.subarray(0,5).toString(),'%PDF-')
      assert(pdf.includes('/StructTreeRoot'),'the PDF is tagged for screen readers')
      if(process.env.QUOTE_PDF)writeFileSync(process.env.QUOTE_PDF,pdf)
      if(process.env.QUOTE_SHOT)await page.screenshot({path:process.env.QUOTE_SHOT,fullPage:true})
    }
    await page.emulateMedia({media:'screen'})

    await page.goto(base+'/admin/studio/quotes?brief='+id,{waitUntil:'networkidle'})
    await page.getByLabel('Title',{exact:true}).fill('New booking system')
    for(const [label,value] of [['Deliverables, one per line','Calendar'],['Exclusions, one per line','Hosting'],['Start date','2027-01-05'],['Delivery date','2027-03-01'],['Milestone title','All work'],['Amount before tax','100.10'],['Payment due','2027-03-01'],['Tax percent','7.5'],['Valid until','2027-01-31']])
      await page.getByLabel(label,{exact:true}).fill(value)
    await page.getByText(/Total BDT 107.61/).waitFor()
    await axe()
    await page.getByRole('button',{name:'Save draft'}).click()
    await page.getByText(/A second person must approve it/).waitFor()
    assert.deepEqual([writes[1].body.terms.subtotal,writes[1].body.terms.tax,writes[1].body.terms.total],[100.1,7.51,107.61])
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
