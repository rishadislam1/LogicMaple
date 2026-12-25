import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const base=process.env.NAV_BASE??'http://127.0.0.1:3000'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(15000)
  const errors=[]
  let documents=0
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())documents++})
  // The API is not needed to travel between pages.
  await page.route('**/api/v1/**',route=>route.fulfill({status:401,json:{}}))
  await page.goto(base+'/about',{waitUntil:'networkidle'})
  await page.evaluate(()=>{window.stayed=true})
  const stayed=async where=>{
    await page.waitForURL(where)
    await page.waitForLoadState('networkidle')
    assert.equal(await page.evaluate(()=>window.stayed),true,'the document reloaded at '+page.url())
  }
  const follow=async path=>{
    await page.evaluate(path=>{
      const link=Object.assign(document.createElement('a'),{href:path,textContent:'follow'})
      document.querySelector('main')?.append(link)??document.body.append(link)
      link.click()
    },path)
    await stayed('**'+path)
  }
  await follow('/store/tools')
  // A search form changes the query and the page reflects it, without reloading.
  await page.locator('input[name=q]').first().fill('cleanup')
  await page.locator('input[name=q]').first().press('Enter')
  await stayed(/\/store\/tools\?.*q=cleanup/)
  assert.equal(await page.locator('input[name=q]').first().inputValue(),'cleanup')
  await follow('/cart')
  await follow('/demo/csv-cleanup')
  await page.goBack()
  await stayed('**/cart')
  await page.getByRole('link',{name:'LogicMaple Academy'}).click()
  await stayed('**/courses')
  assert.equal(documents,1,'only the first page may load a document')
  assert.deepEqual(errors,[])
  console.log('Moved between pages with one document load')
}finally{await browser.close()}
