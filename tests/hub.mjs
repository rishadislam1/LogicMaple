import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:3030'
const channel=randomUUID(),list=randomUUID(),owned=randomUUID(),embed=randomUUID()
const clip={id:owned,title:'Local film',channel,category:'Study',topic:'Travel',seconds:4,released:'2026-01-01',visible:true,rights:true,broken:false,poster:randomUUID(),asset:randomUUID(),youtube:null}
const catalogue={channels:[{id:channel,name:'Studio',visible:true}],videos:[clip,{...clip,id:embed,title:'External film',asset:null,youtube:'abcdefghijk'}],playlists:[{id:list,name:'Series',visible:true,videos:[embed,owned]}]}
const browser=await chromium.launch({channel:'chrome',args:['--test-third-party-cookie-phaseout']})
try{
  for(const width of [360,768,1440]){
    const context=await browser.newContext({viewport:{width,height:900}})
    context.setDefaultTimeout(8000)
    if(width===768)await context.addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const page=await context.newPage()
    let signed=false,saved,blocked=0
    const prefs={historyEnabled:false,later:[],following:[],reactions:[],history:[]}
    const actions=[]
    await page.route('https://www.youtube.com/**',r=>{blocked++;return r.abort()})
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),url=new URL(req.url()).pathname
      const json=value=>r.fulfill({json:value})
      if(url.endsWith('/auth/csrf'))return json({token:'test'})
      if(url.endsWith('/poster'))return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"/>'})
      if(url.endsWith('/play'))return r.fulfill({path:process.env.HUB_TEST_VIDEO,contentType:'video/mp4'})
      if(url.endsWith('/videos'))return json(catalogue)
      if(!signed)return r.fulfill({status:401})
      if(url.endsWith('/videos/me')){
        if(req.method()==='POST'){
          const {action}=req.postDataJSON()
          actions.push(action)
          prefs.historyEnabled=action==='enable'
        }
        return json({revision:actions.length,preferences:prefs})
      }
      if(url.endsWith('/cms')){
        if(req.method()==='POST'){saved=req.postDataJSON();return json({...saved,revision:2})}
        return json({edition:{revision:1,catalogue},reports:[]})
      }
      return r.fulfill({status:404})
    })
    const go=async path=>{await page.goto(base+path);await page.locator('.hub30').waitFor()}
    const audit=async()=>{
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
    }
    await go('/videos/playlist/'+list)
    await page.locator('.hub-grid strong').first().waitFor()
    assert.deepEqual(await page.locator('.hub-grid strong').allTextContents(),['External film','Local film'])
    await audit()
    await go('/videos/watch/'+owned)
    const video=page.locator('video')
    await video.evaluate(async v=>{v.muted=true;await v.play()})
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0.2)
    await video.evaluate(v=>v.pause())
    assert.equal(await page.locator('.hub-tools input[type=checkbox]').isChecked(),false)
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    await audit()
    await go('/videos/watch/'+embed)
    await page.locator('.tube button').waitFor()
    assert.equal(blocked,0)
    await page.locator('.tube button').click()
    await page.locator('.hub30 [role=alert] a').waitFor()
    assert.equal(blocked,1)
    await go('/videos/watch/'+randomUUID())
    await page.locator('.hub30 [role=alert]').waitFor()
    if(width===360){
      await go('/videos/search?q=local')
      await page.locator('.hub-grid strong').waitFor()
      assert.equal(await page.locator('.hub-grid strong').count(),1)
      await go('/admin/media/hub')
      await page.getByText('Editor access required').waitFor()
      signed=true
      await go('/videos/watch/'+owned)
      const history=page.getByLabel(/Keep watch history/)
      await history.click()
      await page.locator('.hub30 input[type=checkbox]:checked:enabled').waitFor()
      await history.click()
      await page.waitForFunction(()=>!document.querySelector('.hub30 label input:checked')&&!document.querySelector('.hub30 label input:disabled'))
      await page.locator('.hub30 button:disabled').first().waitFor({state:'detached'})
      await video.dispatchEvent('playing')
      await page.getByText('Share at current time').click()
      await page.getByLabel('Share link').waitFor()
      assert.deepEqual(actions,['enable','disable'])
      await page.getByLabel('Autoplay next').check()
      await video.dispatchEvent('ended')
      await page.waitForURL('**/watch/'+embed)
      await go('/admin/media/hub')
      await page.getByText('Series',{exact:true}).click()
      await page.locator('ol').getByText('Move down').first().click()
      await page.getByText('Save catalogue').click()
      await page.getByText('Saved',{exact:true}).waitFor()
      assert.deepEqual(saved.catalogue.playlists[0].videos,[owned,embed])
      await audit()
    }
    console.log('Video checks passed',width)
    await context.close()
  }
}finally{await browser.close()}
