import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.WORKSPACE_BASE??'http://127.0.0.1:3000'
const id='11111111-1111-4111-8111-111111111111',one='22222222-2222-4222-8222-222222222222',two='33333333-3333-4333-8333-333333333333'
const at='2026-12-25T00:00:00Z'
const milestone=(mid,position,state,extra={})=>({id:mid,position,title:position===1?'Design':'Delivery',amount:1000,paymentDue:'2027-01-05',target:position===1?'2020-01-05':'2027-03-01',state,revision:2,dependsOn:position===1?[]:[1],blocked:position>1,reviewNote:null,reviewFiles:[],...extra})
const view=role=>({id,title:'Clinic booking system',reference:'LM-1111111111',role,currency:'USD',taxPercent:7.5,revisionsIncluded:1,revisionsUsed:0,
  milestones:[milestone(one,1,'in-review',{reviewNote:'Please check the screens.',reviewFiles:[two]}),milestone(two,2,'planned')],
  files:[{id:two,milestone:one,name:'design.pdf',version:2,size:2048,state:'clean',sha256:'a'.repeat(64),note:null,uploaded:at}],
  messages:[{id:one,milestone:null,author:'manager',mine:false,internal:false,text:'We start on Monday.',at}],
  changes:[{id:two,title:'Extra reports',description:'Monthly report.',amount:500,tax:37.5,extraRevisions:1,due:'2027-04-01',state:'proposed',hash:'b'.repeat(64),proposed:at,decided:null}],
  members:[{id:one,role:'client',label:null}],timeline:[{seq:1,kind:'review',text:'Review requested: 1. Design',internal:false,at}],seq:1})
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],writes=[]
    let role='client',gone=false,lost=true
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/hubs/**',route=>route.abort())
    await page.route('**/api/v1/**',route=>{
      const request=route.request(),path=new URL(request.url()).pathname.slice(7),method=request.method()
      const json=(value,status=200)=>route.fulfill({status,json:value})
      if(path==='/auth/csrf')return json({token:'test'})
      if(path==='/studio/projects/work')return json([{project:id,title:'Clinic booking system',milestone:one,name:'Design',target:'2020-01-05',state:'active',late:true,blocked:false,people:['dev@example.test']}])
      if(method==='GET'&&path==='/studio/projects/'+id)return gone?json({},404):json(view(role))
      if(method==='POST'){
        writes.push({path,body:request.postDataJSON()})
        if(path.endsWith('/messages')&&lost){lost=false;return json({title:'Try again.'},503)}
        return json(view(role))
      }
      return route.fulfill({status:401,json:{}})
    })
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    const url=base+'/me/projects/workspace?id='+id
    await page.goto(url,{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:'1. Design'}).waitFor()
    await page.locator('strong',{hasText:'in this review'}).waitFor()
    // The client sees no team controls.
    assert.equal(await page.getByLabel('Internal note, hidden from the client').count(),0)
    assert.equal(await page.getByText('Propose a change').count(),0)
    await axe()
    await page.getByRole('button',{name:'Approve milestone'}).click()
    assert.equal(writes.length,0)
    await page.getByLabel('I checked the files in this review and confirm my choice.').check()
    await page.getByRole('button',{name:'Approve milestone'}).click()
    await page.waitForTimeout(300)
    assert.deepEqual([writes[0].body.action,writes[0].body.confirm,writes[0].body.revision],['approve',true,2])
    // A lost message is retried with the same identifier.
    await page.getByLabel('Message',{exact:true}).fill('Thank you.')
    await page.getByRole('button',{name:'Send message'}).click()
    await page.getByText('Try again.').waitFor()
    await page.getByRole('button',{name:'Send message'}).click()
    await page.waitForTimeout(300)
    assert.equal(writes[1].body.id,writes[2].body.id)

    role='lead'
    await page.goto(url,{waitUntil:'networkidle'})
    await page.getByText('Propose a change').click()
    await page.getByRole('heading',{name:'People'}).waitFor()
    await axe()
    // Losing access removes the project from the screen.
    gone=true
    await page.reload({waitUntil:'networkidle'})
    await page.getByText('This project is not available to you.').waitFor()
    assert.equal(await page.getByText('We start on Monday.').count(),0)

    await page.goto(base+'/admin/studio/projects',{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:/Week of 2019-12-30/}).waitFor()
    await page.getByText(/dev@example.test 1/).waitFor()
    await page.getByLabel('Late work only').check()
    await page.getByText('Late',{exact:false}).first().waitFor()
    await axe()
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
