import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.STUDIO_BASE??'http://127.0.0.1:3000'
const id='11111111-1111-4111-8111-111111111111'
const text={title:'Website builds',summary:'Websites that work on phones.',examples:['Contact form'],exclusions:['Hosting fees']}
const service={kind:'website',revision:0,en:text,bn:{...text,title:'ওয়েবসাইট'},published:true}
const enquiry={projectType:'website',goal:'A website for our small bakery shop.',features:'Menu and map',currency:'BDT',budgetFrom:null,budgetTo:null,targetDate:null,contactMethod:'email',contact:'owner@example.test'}
const brief={id,revision:2,state:'submitted',reference:'LM-1111111111',enquiry,message:null,assigned:false,mine:false,updated:'2026-12-25T00:00:00Z',submitted:'2026-12-25T00:00:00Z',files:[]}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const errors=[],writes=[]
    let signedIn=true,fail=true
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/v1/**',route=>{
      const request=route.request(),path=new URL(request.url()).pathname.slice(7),method=request.method()
      const json=(value,status=200)=>route.fulfill({status,json:value})
      if(path==='/studio/services')return json({services:[service],samples:[{id,service:'website',title:'Clinic site',summary:'Booking page.',link:null}]})
      if(path==='/auth/csrf')return json({token:'test'})
      if(path==='/studio/briefs')return signedIn?json([]):json({},401)
      if(path.startsWith('/studio/briefs/')){
        writes.push({method,path,body:request.postDataJSON()})
        // The first send is lost on the way; the retry must reuse the same enquiry.
        if(path.endsWith('/submit')&&fail){fail=false;return json({title:'Try again.'},503)}
        return json(path.endsWith('/submit')?brief:{...brief,state:'draft',revision:1,submitted:null})
      }
      if(path==='/admin/studio/briefs')return json([brief])
      if(path==='/admin/studio/content')return json({services:[service],samples:[]})
      return route.fulfill({status:401,json:{}})
    })
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run('.automation')).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
    }
    await page.goto(base+'/services',{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:'Website builds'}).waitFor()
    await page.getByText('Clinic site').waitFor()
    await axe()
    await page.goto(base+'/services/website',{waitUntil:'networkidle'})
    await page.getByText('Hosting fees').waitFor()
    await axe()

    await page.goto(base+'/services/request?type=website',{waitUntil:'networkidle'})
    assert.equal(await page.getByLabel('Project type').inputValue(),'website')
    for(const label of ['What should it achieve?','Features you need','Email address'])
      assert.equal(await page.getByLabel(label).inputValue(),'')
    await page.getByLabel('What should it achieve?').fill(enquiry.goal)
    await page.getByLabel('Features you need').fill(enquiry.features)
    await page.getByLabel('Email address').fill(enquiry.contact)
    await page.getByRole('checkbox').check()
    await axe()
    await page.getByRole('button',{name:'Send brief'}).click()
    await page.getByText('Try again.').waitFor()
    await page.getByRole('button',{name:'Send brief'}).click()
    await page.getByText('Your brief was received').waitFor()
    await page.getByText(brief.reference).waitFor()
    assert.equal(new Set(writes.map(w=>w.path.split('/')[3])).size,1)

    await page.goto(base+'/admin/studio',{waitUntil:'networkidle'})
    await page.getByRole('heading',{name:/LM-1111111111/}).waitFor()
    await page.getByRole('button',{name:'Save service'}).waitFor()
    await axe()

    signedIn=false
    await page.goto(base+'/services/request',{waitUntil:'networkidle'})
    await page.getByRole('link',{name:'Sign in to write your brief'}).waitFor()
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
