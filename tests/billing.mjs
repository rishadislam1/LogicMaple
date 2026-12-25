import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.BILLING_BASE??'http://127.0.0.1:3000'
const id='11111111-1111-4111-8111-111111111111',inv='22222222-2222-4222-8222-222222222222',pay='33333333-3333-4333-8333-333333333333'
const at='2026-12-26T00:00:00Z'
const payment=(pid,state,extra={})=>({id:pid,amount:400,state,redirect:null,created:at,paid:state==='paid'?at:null,refunds:[],...extra})
const account=(role,payments)=>({id,title:'Clinic website',reference:'LM-1111111111',role,currency:'USD',gateway:'simulator',handoverAfterPayment:true,
  invoices:role==='developer'?[]:[{id:inv,number:'LM-INV-00001',milestone:inv,title:'Design',amount:1000,tax:75,total:1075,due:'2020-01-05',issued:at,paid:400,refunded:0,outstanding:675,credit:0,state:'part-paid',overdue:true,payments}],
  ready:role==='lead'?[{milestone:pay,title:'Delivery',total:2150,due:'2027-03-01'}]:[],
  history:[{invoice:inv,payment:pay,kind:'received',amount:400,note:null,at}],handoverVersion:3,
  handover:['repository','hosting','documentation','training','support'].map(key=>({key,state:key==='documentation'?'delivered':key==='training'?'not-applicable':'confirmed',note:null})),
  supportStarts:'2027-01-01',supportEnds:'2027-02-01',issues:[{id:pay,title:'Footer link is broken.',state:'open',resolution:null,opened:at,resolved:null}],
  accepted:[{subject:'1. Design',version:1,items:['work.pdf v2 '+'a'.repeat(64)],openIssues:[],note:null,at}],ready2Accept:true,closed:null,closeNote:null,purged:null})
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],writes=[]
    let role='client',open=false,lost=true,denied=false
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/hubs/**',route=>route.abort())
    await page.route('**/api/v1/**',route=>{
      const request=route.request(),path=new URL(request.url()).pathname.slice(7),method=request.method()
      const json=(value,status=200)=>route.fulfill({status,json:value})
      const payments=[payment(pay,'paid'),...open?[payment(inv,'pending')]:[]]
      if(path==='/auth/csrf')return json({token:'test'})
      if(path==='/studio/finance')return denied?json({},403):json([{project:id,reference:'LM-1111111111',title:'Clinic website',number:'LM-INV-00001',total:1075,paid:400,refunded:0,outstanding:675,currency:'USD',state:'part-paid',due:'2020-01-05',overdue:true,pending:0,disputed:false}])
      if(method==='GET'&&path==='/studio/projects/'+id+'/account')return json(account(role,payments))
      if(method==='POST'){
        writes.push({path,body:request.postDataJSON()})
        if(path.endsWith('/payments')){if(lost){lost=false;return json({title:'Try again.'},503)} open=true;payments.push(payment(inv,'pending'))}
        return json(account(role,payments))
      }
      return route.fulfill({status:401,json:{}})
    })
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    const url=base+'/me/projects/account?id='+id
    await page.goto(url,{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:'LM-INV-00001 · Design'}).waitFor()
    await page.getByText('Test payments only. No real money moves.').waitFor()
    // A client has no finance controls.
    assert.equal(await page.getByText('Refund or dispute').count(),0)
    assert.equal(await page.getByRole('button',{name:'Issue invoice'}).count(),0)
    await axe()
    // A retried payment keeps its operation id.
    await page.getByLabel('Amount to pay now (USD)').fill('100')
    await page.getByRole('button',{name:'Pay',exact:true}).click()
    await page.getByText('Try again.').waitFor()
    await page.getByLabel('Amount to pay now (USD)').fill('100')
    await page.getByRole('button',{name:'Pay',exact:true}).click()
    await page.getByRole('button',{name:'Simulate success'}).click()
    await page.waitForTimeout(300)
    assert.equal(writes[0].body.key,writes[1].body.key)
    assert.equal(writes[2].body.action,'success')
    const count=writes.length
    await page.getByRole('button',{name:'Accept handover'}).click()
    assert.equal(writes.length,count)
    await page.getByLabel('I accept this version of the handover. Open issues stay recorded.').check()
    await page.getByRole('button',{name:'Accept handover'}).click()
    await page.waitForTimeout(300)
    assert.deepEqual([writes.at(-1).body.version,writes.at(-1).body.confirm],[3,true])

    role='lead';open=false
    await page.goto(url,{waitUntil:'networkidle'})
    await page.getByText('Refund or dispute').click()
    await page.getByRole('button',{name:'Issue invoice'}).waitFor()
    await page.getByText('Close the project').click()
    await axe()
    role='developer'
    await page.reload({waitUntil:'networkidle'})
    await page.getByRole('heading',{name:'Handover checklist'}).waitFor()
    assert.equal(await page.getByRole('heading',{name:'Invoices'}).count(),0)

    role='client'
    await page.goto(base+'/me/projects/receipt?id='+id+'&payment='+pay,{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:'Payment receipt'}).waitFor()
    await page.getByAltText('LogicMaple — Intelligent and sustainable growth').last().waitFor()
    await axe()
    await page.emulateMedia({media:'print'})
    assert.equal(await page.getByRole('button',{name:'Print or save as PDF'}).isVisible(),false)
    await page.emulateMedia({media:'screen'})

    await page.goto(base+'/admin/studio/finance',{waitUntil:'networkidle'})
    await page.getByText('LM-INV-00001 · Clinic website · LM-1111111111').waitFor()
    await axe()
    denied=true
    await page.reload({waitUntil:'networkidle'})
    await page.getByText('Finance access with MFA is required.').waitFor()
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
