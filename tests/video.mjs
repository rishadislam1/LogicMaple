import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base='http://127.0.0.1:3031'
const id='31000000-0000-4000-8000-000000000001'
const url=base+'/media/player/'+id
const files=new Map()
const raw=readFileSync(process.env.VIDEO_TEST_OUTPUT)
for(let start=0;start<raw.length;){
  const newline=raw.indexOf(10,start)
  assert.ok(newline>start)
  const [name,length]=raw.subarray(start,newline).toString().split(' ')
  start=newline+1
  files.set(name,raw.subarray(start,start+Number(length)))
  start+=Number(length)
}
for(const name of ['poster.jpg','720.m3u8','360.m3u8','360-000.ts','720-000.ts'])assert.ok(files.has(name))
files.set('master.m3u8','#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=900000\n360.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2200000\n720.m3u8\n')
files.set('captions.vtt','WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nWelcome\n\n00:00:03.000 --> 00:00:05.000\nSolar panels\n')
const clip={title:'Solar basics',language:'en',product:null,captions:[{start:0,end:3,text:'Welcome'},{start:3,end:5,text:'Solar panels'}],
  chapters:[{second:0,title:'First'},{second:2,title:'Example'}]}
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    page.setDefaultTimeout(15000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    let state={revision:0,seconds:1,notes:[]},deny=false
    const requested=[]
    let offset=0,interrupted=false
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'test'})
      if(path.endsWith('/videos'))return json({channels:[{id,name:'Studio'}],playlists:[],videos:[
        {id,channel:id,title:clip.title,category:'Energy',topic:'Solar',seconds:6,released:'2026-01-01',stream:id}]})
      if(!path.includes('/media/video'))return route.fulfill({status:401})
      if(deny)return route.fulfill({status:403})
      const info=()=>({id,offset,size:524300,state:offset===524300?'queued':'uploading',attempts:0})
      if(path.endsWith('/video')){
        assert.equal(req.postDataJSON().rightsConfirmed,true)
        return json(info())
      }
      if(path.endsWith('/upload')){
        if(req.method()==='GET')return json(info())
        if(offset&&!interrupted){interrupted=true;return route.abort()}
        const body=req.postDataJSON()
        assert.equal(body.offset,offset)
        offset+=Buffer.from(body.bytes,'base64').length
        return json(info())
      }
      if(path.endsWith('/progress')){
        if(req.method()==='POST'){
          assert.equal(req.headers()['x-csrf'],'test')
          const change=req.postDataJSON()
          state={...change,revision:state.revision+1}
        }
        return json(state)
      }
      if(path.includes('/files/')){
        const name=path.split('/').pop()
        requested.push(name)
        const contentType={jpg:'image/jpeg',ts:'video/mp2t',vtt:'text/vtt',m3u8:'application/vnd.apple.mpegurl'}[name.split('.').pop()]
        return route.fulfill({body:files.get(name),contentType})
      }
      return json(clip)
    })
    const audit=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await page.goto(url)
    const video=page.locator('video')
    await video.waitFor()
    await page.waitForFunction(()=>document.querySelector('video').currentTime>=.95)
    assert.ok(requested.some(s=>s.endsWith('.ts')))
    await video.evaluate(v=>{v.muted=true;return v.play()})
    await page.waitForFunction(()=>document.querySelector('video').currentTime>1.3)
    await video.evaluate(v=>v.pause())
    await page.waitForFunction(()=>!!document.querySelector('.lm-video [role=status]')?.textContent)
    await page.locator('.lm-video input[type=search]').fill('Solar')
    const cue=page.locator('.lm-video li button')
    assert.equal(await cue.count(),1)
    await cue.click()
    await page.waitForFunction(()=>document.querySelector('video').currentTime>=3)
    assert.equal(await cue.getAttribute('aria-current'),'true')
    await page.getByText(/0:02 · Example/).click()
    assert.equal(Math.floor(await video.evaluate(v=>v.currentTime)),2)
    await page.locator('.lm-video select').selectOption('1.5')
    assert.equal(await video.evaluate(v=>v.playbackRate),1.5)
    await page.locator('.lm-video textarea').fill('Review diagrams')
    await page.getByRole('button',{name:t('Add note','নোট রাখুন')}).click()
    await page.getByText(/0:02 · Review diagrams/).waitFor()
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=1.95)
    await page.getByText(/0:02 · Review diagrams/).waitFor()
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/video-'+width+'.png',fullPage:true})
    await video.press('ArrowRight')
    await page.waitForFunction(()=>document.querySelector('video').currentTime>=5)
    await page.goto(base+'/videos/watch/'+id+'?t=3')
    await page.waitForFunction(()=>document.querySelector('video')?.currentTime>=2.95)
    await page.locator('.lm-video input[type=search]').fill('Solar')
    await page.locator('.lm-video li button').click()
    await page.locator('.hub-tools button').first().click()
    assert.equal(new URL(await page.locator('.hub30 input[readonly]').inputValue()).searchParams.get('t'),'3')
    await audit()
    await page.evaluate(()=>window.dispatchEvent(new Event('lm-reader-reset')))
    await page.locator('.lm-video video').waitFor({state:'detached'})
    assert.equal(await page.getByText(/Review diagrams/).count(),0)
    await page.goto(url)
    await page.addInitScript(()=>{
      Object.defineProperty(window,'MediaSource',{value:undefined})
      Object.defineProperty(window,'ManagedMediaSource',{value:undefined})
      HTMLMediaElement.prototype.canPlayType=()=>''
    })
    await page.reload()
    await page.getByText(/Playback unavailable|ভিডিও চলছে না/).waitFor()
    await page.getByText(/Solar panels/).waitFor()
    deny=true
    await page.reload()
    await page.getByText(/Access denied|অনুমতি নেই/).waitFor()
    assert.equal(await video.count(),0)
    deny=false
    await page.goto(base+'/admin/media/video')
    await page.locator('.lm-video form').waitFor()
    await audit()
    await page.locator('input[type=file]').setInputFiles({name:'owned.mp4',mimeType:'video/mp4',buffer:Buffer.alloc(524300)})
    await page.locator('input[name=title]').fill('Local test')
    await page.locator('textarea[name=captions]').fill('0 3 Example')
    await page.locator('textarea[name=chapters]').fill('0 Start')
    await page.locator('input[name=rights]').check()
    await page.locator('.lm-video form button').click()
    await page.getByText(/Check the file|ফাইল, তথ্য/).waitFor()
    assert.equal(offset,524288)
    await page.getByRole('button',{name:t('Resume with same file','একই ফাইল দিয়ে চালান')}).click()
    await page.getByText(/queued/).waitFor()
    assert.equal(offset,524300)
    assert.deepEqual(errors,[])
    await page.close()
    console.log(width,'HLS, seek, speed, keyboard, notes, resume, fallback, denial, upload form and axe passed')
  }
}finally{await browser.close()}
