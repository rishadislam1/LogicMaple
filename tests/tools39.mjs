import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:3039'
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(8000)
    if(width===768)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',d=>d.accept())
    const axe=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    let admin=false,history=[],quota=false,deleted=false
    const current={version:0,enabled:true,external:false,budget:100,daily:2,features:['cv'],prompt:'Use evidence'}
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'csrf'})
      if(path.endsWith('/tools/filters'))return json({kind:'programmes',degree:'1',country:'DE'})
      if(path.endsWith('/tools/history')){
        if(req.method()==='DELETE'){history=[];deleted=true;return json(1)}
        return json(history)
      }
      if(path.endsWith('/tools/run')){
        if(quota)return route.fulfill({status:429,json:{}})
        const input=req.postDataJSON()
        assert.equal(input.external,false)
        const output=input.feature==='assistant'?'Unknown':'Profile draft'
        if(input.save)history.push({...input,id:randomUUID(),created:new Date().toISOString(),output})
        return json({feature:input.feature,output,mode:'local',version:0,sources:[]})
      }
      if(path.endsWith('/admin/evaluate'))return json([{test:'Prompt safety',passed:true}])
      if(path.endsWith('/tools/admin')&&admin){
        if(req.method()==='POST')Object.assign(current,req.postDataJSON(),{version:1})
        return json({current,available:['cv'],provider:false,requests:2,units:10,versions:[]})
      }
      return route.fulfill({status:401,json:{}})
    })
    const box=page.locator('main .lm-tools')
    await page.goto(base+'/tools')
    await box.locator('summary').click()
    await box.locator('form input').fill('masters in Germany')
    await box.locator('form button').click()
    await box.locator('span input').fill('IT')
    await box.locator('select').selectOption('0')
    assert.match(await box.locator('a').getAttribute('href'),/degree=0&country=IT/)
    await axe()
    await page.goto(base+'/me/tools?programme='+randomUUID())
    const submit=box.locator('form button')
    await box.locator('textarea').fill('Language?')
    await submit.click()
    await box.getByText('Unknown',{exact:true}).waitFor()
    await box.locator('select').selectOption('cv')
    await box.locator('textarea').fill('My experience')
    await box.locator('[name=save]').check()
    await submit.click()
    await box.locator('summary').waitFor()
    await axe()
    await box.locator('button').filter({hasText:/Delete history|ইতিহাস মুছুন/}).click()
    await box.locator('summary').waitFor({state:'detached'})
    assert(deleted)
    quota=true
    await submit.click()
    await box.getByText(/Usage limit|ব্যবহারের সীমা/).waitFor()
    await page.goto(base+'/admin/ai')
    await box.getByText(/authorized account|অনুমোদিত/).waitFor()
    assert.equal(await box.locator('form').count(),0)
    admin=true
    await page.reload()
    await box.locator('form button').first().click()
    await box.getByText(/Prompt safety/).waitFor()
    await axe()
    await box.locator('input').first().uncheck()
    await box.locator('form button').last().click()
    await box.locator('legend').getByText('v1').or(box.locator('legend').filter({hasText:'v1'})).first().waitFor()
    assert.equal(current.enabled,false)
    assert.deepEqual(errors,[])
    console.log('Student tools, limits, admin and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
