import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base='http://127.0.0.1:3027'
import {idFor,id,book} from './tutorial-fixture.mjs'
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(10000)
    const bn=width===768
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    let access=false,saved
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),path=new URL(req.url()).pathname
      if(path.includes('/check/'))return r.fulfill({json:req.postDataJSON()==='30'})
      if(path.endsWith('/auth/csrf'))return r.fulfill({json:{token:'fixture'}})
      if(path.includes('/cms')&&!access)return r.fulfill({status:403})
      if(req.method()==='POST'&&path.endsWith('/cms')){
        assert.equal(req.headers()['x-csrf'],'fixture')
        saved=req.postDataJSON().book
        return r.fulfill({json:{id,revision:2,book:saved}})
      }
      if(path.endsWith(id))return r.fulfill({json:{id,revision:1,book}})
      if(path.endsWith('/tutorials')||path.endsWith('/cms'))return r.fulfill({json:{items:[{...book,id}],more:false,canPublish:true}})
      return r.fulfill({status:401})
    })
    async function audit(){
      if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    const text=s=>page.getByText(s,{exact:true})
    await page.goto(base+'/tutorials')
    await text(book.title).waitFor()
    await audit()
    await text(book.title).click()
    await text('Session 0').click()
    const title=n=>page.locator('article h2').filter({hasText:'Session '+n}).waitFor()
    await title(0)
    const bookmark=page.url()
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/tutorial-'+width+'.png',fullPage:true})
    await page.locator('aside input').fill('Session 5')
    assert.equal(await page.locator('aside li').count(),1)
    await page.locator('article nav a').last().click()
    await title(1)
    await page.goBack();await title(0)
    await page.goForward();await title(1)
    await page.locator('article nav a').first().click();await title(0)
    assert.equal(page.url(),bookmark)
    await text('Session 5').click();await title(5)
    await page.locator('article form input').fill('30')
    await page.locator('article form button').click()
    await text(bn?'সঠিক':'Correct').waitFor()
    await page.locator('article nav button').click()
    await text(bn?'পাঠ শেষ':'Tutorial complete').waitFor()
    await page.goto(base+'/admin/content/tutorials')
    await page.getByText(/Access denied|অনুমতি নেই/).waitFor()
    access=true
    await page.reload()
    await text(book.title).click()
    await page.locator('summary').first().click()
    const chapters=page.locator('.branch .branch > summary').filter({hasText:'Topic'})
    await chapters.first().click()
    await page.getByRole('button',{name:/Duplicate chapter|অধ্যায় নকল/}).click()
    await page.getByRole('button',{name:/Down|নিচে/}).last().press('Enter')
    await audit()
    await chapters.last().dragTo(chapters.first())
    await page.getByRole('button',{name:/Save draft|খসড়া রাখুন/}).click()
    await page.getByText(/Saved ·|সংরক্ষিত ·/).waitFor()
    const order=saved.parts[0].chapters
    assert.equal(order.length,4)
    assert.equal(order[0].id,idFor(4))
    assert.equal(order[2].pages[0].id,idFor(10))
    assert.notEqual(order[1].pages[0].id,idFor(10))
    await page.getByRole('button',{name:/Preview|পূর্বরূপ/}).click()
    await text('Session 0').click();await title(0)
    await page.goto(bookmark);await title(0)
    await page.close()
    console.log(width,'reader, navigation, completion, CMS, keyboard, drag, duplication and axe passed')
  }
}finally{await browser.close()}
