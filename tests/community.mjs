import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:3037'
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const bn=width===768
    const t=(a,b)=>bn?b:a
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    let admin=false,story,request
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'csrf'})
      if(!path.includes('/community/'))return route.fulfill({status:401})
      const post=req.method()==='POST'
      if(post)assert.equal(req.headers()['x-csrf'],'csrf')
      const body=post&&req.postDataJSON()
      if(path.endsWith('/queue')){
        if(!admin)return route.fulfill({status:403})
        if(post){
          assert.equal(body.post,request.id)
          assert.equal(body.action,'resolve')
          assert.equal(body.reason,'Updated source')
          request.state='resolved'
          return json(true)
        }
        return json({items:request.state==='pending'?[{...request,blocked:false,reports:[],history:[{action:'post',created:request.created,reason:''}]}]:[],more:false})
      }
      const experience=path.includes('/experience/')
      if(post){
        const row={id:randomUUID(),topic:randomUUID(),text:body.text,state:'pending',kind:experience?'experience':'correction',revision:1,created:new Date().toISOString(),mine:true,likes:0}
        if(experience){
          if(body.action==='post'){assert.ok(body.consent);assert.equal(body.text,'language');story=row}
          else{assert.equal(body.action,'withdraw');story=undefined}
        }else request=row
        return json(true)
      }
      const value=experience?story:request
      return json({signedIn:true,blocked:false,canPost:true,entries:value?[value]:[],summary:[]})
    })
    async function audit(){
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    let section=page.locator('.community').last()
    const button=(a,b)=>section.getByRole('button',{name:t(a,b),exact:true})
    await page.goto(base+'/stories')
    await section.locator('select').selectOption('language')
    await button('Submit','জমা দিন').click()
    assert.equal(story,undefined)
    await section.locator('[name=consent]').check()
    await button('Submit','জমা দিন').click()
    await button('Withdraw','প্রত্যাহার').waitFor()
    await audit()
    await button('Withdraw','প্রত্যাহার').click()
    await section.locator('[name=consent]').waitFor()
    await page.goto(base+'/report')
    section=page.locator('.community')
    await section.locator('textarea').fill('Check the spelling on the about page.')
    await button('Submit','জমা দিন').click()
    await button('Withdraw','প্রত্যাহার').waitFor()
    await page.goto(base+'/admin/community')
    await section.getByText(t('Access denied','অনুমতি নেই')).waitFor()
    admin=true
    await page.reload()
    await section.locator('[name=action]').selectOption('resolve')
    await section.locator('summary').click()
    await section.locator('textarea').fill('Updated source')
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/moderation-'+width+'.png',fullPage:true})
    await button('Record decision','সিদ্ধান্ত সংরক্ষণ').click()
    await section.getByText(t('Queue empty','তালিকা খালি')).waitFor()
    await page.goto(base+'/policies/community')
    await audit()
    assert.deepEqual(errors,[])
    console.log('Consent, withdrawal, private correction, moderation denial, resolution and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
