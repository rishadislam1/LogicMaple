import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {id,idFor,book} from './tutorial-fixture.mjs'

const base='http://127.0.0.1:3027'
const library=base+'/me/reading'
const path='/tutorials/'+id+'/'+idFor(10)
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const bn=width===768
    const t=(en,b)=>bn?b:en
    const context=await browser.newContext({viewport:{width,height:900}})
    context.setDefaultTimeout(10000)
    const cookies=[{url:base,name:'lm-signed-in',value:'1'}]
    if(bn)cookies.push({url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'})
    await context.addCookies(cookies)
    const state={owner:idFor(99),revision:0,library:{history:[],goal:0}}
    let offline=false,changed=false,signed=true
    const respond=r=>{
      const req=r.request(),url=new URL(req.url()).pathname
      const json=value=>r.fulfill({json:value})
      if(url.endsWith('/auth/csrf'))return json({token:'fixture'})
      if(url.endsWith('/auth/admin/inbox'))return json([])
      if(url.endsWith('/auth/me'))return json({id:state.owner,email:'reader@example.test',roles:['student'],sessions:[],mfa:true})
      if(url.endsWith('/auth/logout')){signed=false;return json({status:'ok'})}
      if(url.endsWith('/tutorials/'+id)){
        const data=structuredClone(book)
        if(changed)data.parts[0].chapters[0].pages[0].text='Revised example'
        return json({id,book:data,revision:0})
      }
      if(url.includes('/courses/exams/'))return r.fulfill({status:404}) // This chapter has no graded practice.
      if(url.includes('/offline/'))return r.fulfill({contentType:'text/plain',body:'Public text'})
      if(url.endsWith('/me/reading')){
        if(!signed)return r.fulfill({status:401})
        if(req.method()==='GET')return json(state)
        if(offline)return r.abort()
        const {owner,expected,item,action,goal}=req.postDataJSON()
        assert.equal(req.headers()['x-csrf'],'fixture')
        assert.equal(owner,state.owner)
        if(expected!==state.revision)return r.fulfill({status:409})
        const l=state.library
        if(action==='goal')l.goal=goal
        else if(action==='clear')state.library={history:[],goal:0}
        else{
          const old=l.history.find(v=>v.item.path===item.path)
          l.history=l.history.filter(v=>v!==old)
          if(action!=='delete')l.history.unshift({item:action==='visit'&&old?old.item:item,at:'2026-12-22T01:00:00Z'})
        }
        state.revision++
        return json(state)
      }
      return json({items:[],more:false})
    }
    await context.route('**/api/v1/**',respond)
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(9000)
    page.on('dialog',d=>d.accept())
    const button=name=>page.getByRole('button',{name,exact:true})
    const synced=()=>page.locator('.personal').getByText(t('Synced','সংরক্ষিত'),{exact:true}).first().waitFor()
    async function audit(){
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await page.goto(base+path)
    await synced()
    await page.getByText('Observe a row',{exact:true}).evaluate(p=>{
      const range=document.createRange()
      range.selectNodeContents(p)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
    })
    await page.locator('.personal blockquote').first().waitFor()
    await page.locator('.personal textarea').fill('Only my account')
    await page.locator('.personal select').selectOption('blue')
    await page.locator('.personal input[type=range]').fill('47')
    await page.locator('.personal input[maxlength="60"]').fill('Data')
    await button(t('Highlight','দাগ দিন')).click()
    await page.locator('.personal mark').waitFor()
    assert.equal(await page.evaluate(()=>CSS.highlights.get('lm-blue')?.size),1)
    await audit()
    const device=await browser.newContext({viewport:{width:400,height:850}})
    await device.addCookies(cookies)
    await device.route('**/api/v1/**',respond)
    const resume=await device.newPage()
    resume.setDefaultTimeout(10000)
    await resume.goto(library)
    await resume.locator('.shelf header a').click()
    await resume.waitForURL(url=>url.pathname===path)
    await resume.locator('.personal mark').waitFor()
    assert.equal(new URL(resume.url()).pathname,path)
    assert.equal(await resume.locator('.personal input[type=range]').inputValue(),'47')
    assert.equal(await resume.locator('.personal input[maxlength="60"]').inputValue(),'Data')
    await device.close()
    offline=true
    await button(t('Mark complete','সম্পূর্ণ করুন')).click()
    await page.getByText(/Unsynced edit|এই ট্যাবে/).waitFor()
    offline=false
    state.revision++
    state.library.goal=7
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await button(t('Apply my edit','আমার পরিবর্তন রাখুন')).click()
    await synced()
    assert.equal(state.library.history[0].item.percent,100)
    assert.equal(state.library.goal,7)
    changed=true
    await page.reload()
    await page.getByText(/Text changed|লেখা বদলেছে/).waitFor()
    assert.equal(await page.evaluate(()=>CSS.highlights.has('lm-blue')),false)
    const readerPage=await context.newPage()
    await readerPage.goto(base+path)
    await readerPage.getByText('Only my account',{exact:true}).waitFor()
    await page.goto(library)
    await synced()
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/reading-'+width+'.png',fullPage:true})
    for(const label of [t('Saved','সংরক্ষিত'),t('Annotated','নোটসহ'),t('Completed','সম্পূর্ণ')]){
      await button(label).click()
      await page.locator('.shelf mark').waitFor()
    }
    for(const name of [t('Download free page','বিনামূল্যে পাতা নামান'),t('Export library','পাঠাগার রপ্তানি')]){
      const [file]=await Promise.all([page.waitForEvent('download'),button(name).click()])
      assert.equal(await file.failure(),null)
    }
    await page.locator('input[name=pages]').fill('12')
    await button(t('Set goal','লক্ষ্য রাখুন')).click()
    await page.locator('progress[max="12"]').waitFor()
    await button(t('Delete entry','মুছুন')).click()
    await page.locator('.shelf article').waitFor({state:'detached'})
    assert.equal(state.library.history.length,0)
    const settings=await context.newPage()
    await settings.goto(base+'/me/settings')
    await settings.getByRole('button',{name:t('Sign out','সাইন আউট')}).click()
    await readerPage.locator('.personal').waitFor({state:'detached'})
    await page.locator('.shelf a[href="/auth/sign-in"]').waitFor()
    assert.equal(await readerPage.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('Only my account')),false)
    assert.deepEqual(await page.evaluate(()=>caches.keys()),[])
    assert.deepEqual(errors,[])
    await context.close()
    console.log(width,'selection, conflict, orphan, filters, download, delete, logout, cache and axe passed')
  }
}finally{await browser.close()}
