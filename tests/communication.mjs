import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readdirSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'

const base='http://127.0.0.1:3038'
const axe=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const token='a1'.repeat(24)
const browser=await chromium.launch({channel:'chrome'})

async function until(check,label){
  for(let i=0;i<100;i++){if(await check())return;await new Promise(r=>setTimeout(r,80))}
  assert.fail('Timed out: '+label)
}
async function audit(page){
  await page.addScriptTag({path:axe})
  assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow')
}
const shot=(page,name)=>process.env.LM_SCREENSHOTS&&page.screenshot({path:process.env.LM_SCREENSHOTS+'/'+name+'.png',fullPage:true})
async function open(width,member=true){
  const bn=width===768
  const page=await browser.newPage({viewport:{width,height:900}})
  page.setDefaultTimeout(15000)
  const cookies=member?[{url:base,name:'lm-signed-in',value:'1'}]:[]
  if(bn)cookies.push({url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'})
  if(cookies.length)await page.context().addCookies(cookies)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  return {page,errors,t:(a,b)=>bn?b:a}
}
async function hub(page){
  const state={sockets:[],opened:0}
  await page.route('**/hubs/notifications/negotiate*',route=>{
    state.opened++
    return route.fulfill({json:{negotiateVersion:1,connectionId:'c'+state.opened,connectionToken:'t'+state.opened,
      availableTransports:[{transport:'WebSockets',transferFormats:['Text','Binary']}]}})
  })
  await page.routeWebSocket(/\/hubs\/notifications\?/,ws=>{
    state.sockets.push(ws)
    ws.onMessage(m=>{if(String(m).includes('"protocol"'))ws.send('{}\u001e')})
  })
  return state
}
const notice=(seq,kind,detail,title='',changes='',read=false)=>({id:uid(seq),seq,kind,detail,created:'2026-12-20T10:00:00Z',read,title,changes})

async function member(width){
  const {page,errors,t}=await open(width)
  const live=await hub(page)
  let notices=[...Array(24)].map((_,i)=>notice(24-i,i%2?'programme-changed':'deadline-alarm',uid(500+i),'Sample award '+(24-i),i%2?'fees,deadlines':'due-7,estimated',i>3))
  let settings={revision:0,choices:{language:'en',zone:'UTC',quietFrom:null,quietTo:null,cadence:'instant',digestHour:9,inboxOff:['news'],email:[]},emailAvailable:false,suppressed:null}
  let signedIn=true,down=false,conflict=false,saved
  const topic={programmes:'programme-changed',deadlines:'deadline-alarm'}
  await page.route('**/api/v1/**',route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api','')
    const json=(value,status=200)=>route.fulfill({status,json:value})
    if(path==='/v1/auth/csrf')return json({token:'csrf'})
    if(!path.startsWith('/v1/notifications'))return route.fulfill({status:path==='/v1/site'?200:401,json:{}})
    if(req.method()!=='GET')assert.equal(req.headers()['x-csrf'],'csrf')
    if(!signedIn)return json({},401)
    if(down)return json({detail:'private diagnostics'},503)
    if(path==='/v1/notifications'){
      const q=url.searchParams,before=Number(q.get('before')||1e9)
      const rows=notices.filter(n=>n.seq<before&&(!q.get('topic')||n.kind===topic[q.get('topic')])&&(q.get('unread')!=='true'||!n.read))
      return json({items:rows.slice(0,20),latest:Math.max(...notices.map(n=>n.seq)),unread:notices.filter(n=>!n.read).length,more:rows.length>20})
    }
    if(path.endsWith('/read-all')){notices=notices.map(n=>({...n,read:true}));return route.fulfill({status:204})}
    if(path.endsWith('/read')){notices=notices.map(n=>path.includes(n.id)?{...n,read:true}:n);return route.fulfill({status:204})}
    if(path.endsWith('/deliveries'))return json({items:[{id:uid(900),state:'sent',notices:3,attempts:1,created:'2026-12-20T10:00:00Z',finished:'2026-12-20T10:01:00Z',reason:''}],more:false})
    if(path.endsWith('/resume')){settings={...settings,suppressed:null};return json(settings)}
    if(path.endsWith('/preferences')){
      if(req.method()==='GET')return json(settings)
      if(conflict)return json({},409)
      saved=req.postDataJSON()
      assert.equal(saved.revision,settings.revision)
      settings={...settings,revision:settings.revision+1,choices:saved.choices}
      return json(settings)
    }
    return json({},404)
  })
  const box=page.locator('.updates')
  const button=(a,b)=>box.getByRole('button',{name:t(a,b)})
  await page.goto(base+'/me/inbox')
  await until(async()=>await box.locator('.list li').count()===20,'first page')
  assert.equal(await box.locator('li[data-read=false]').count(),4)
  assert.match(await box.locator('.list li').first().innerText(),width===768?/৭ দিনের মধ্যে শেষ, আনুমানিক তারিখ/:/closes within 7 days, estimated date/)
  await audit(page);await shot(page,'inbox-'+width)
  await button('Show older updates','আগের আপডেট দেখুন').click()
  await until(async()=>await box.locator('.list li').count()===24,'older page')
  await box.locator('select').selectOption('programmes')
  await until(async()=>await box.locator('.list li').count()===12,'topic filter')
  await box.locator('input[type=checkbox]').check()
  await until(async()=>await box.locator('.list li').count()===2,'unread filter')
  await box.locator('li').first().getByRole('button').click()
  await until(async()=>await box.locator('.list li').count()===1,'mark one read')
  await button('Mark all as read','সব পঠিত করুন').click()
  await box.getByText(t('No updates match these filters.','এই ফিল্টারে কোনো আপডেট নেই।')).waitFor()
  await audit(page)
  await box.locator('input[type=checkbox]').uncheck()
  await box.locator('select').selectOption('')
  await until(async()=>await box.locator('.list li').count()===20,'all topics')

  // An update created while the socket is down appears after reconnect, with no signal for it.
  await until(()=>live.sockets.length===1,'socket')
  notices=[notice(30,'news','/articles','Missed while offline'),...notices]
  live.sockets.at(-1).close({code:1011,reason:'test drop'})
  await until(()=>live.sockets.length===2,'reconnect')
  await box.getByText('Missed while offline').waitFor()
  // An instant signal carries only identifiers. The page fetches the content.
  notices=[notice(31,'video-added',uid(700),'New channel video'),...notices]
  live.sockets.at(-1).send(JSON.stringify({type:1,target:'Notice',arguments:[{v:1,seq:31,id:uid(31),kind:'video-added'}]})+'\u001e')
  await box.getByText('New channel video').waitFor()
  assert.equal(await box.getByText('New channel video').count(),1)

  await page.goto(base+'/me/settings/notifications')
  await box.locator('form').waitFor()
  assert.equal(await box.locator('input[name^=email-]:checked').count(),0)
  assert.ok(await box.locator('[name=inbox-account]').isDisabled())
  await audit(page)
  await box.locator('[name=email-deadlines]').check()
  await box.locator('[name=inbox-videos]').uncheck()
  await box.locator('[name=zone]').fill('Asia/Dhaka')
  await box.locator('[name=cadence]').selectOption('daily')
  await box.locator('[name=hour]').selectOption('8')
  await box.locator('[name=quiet]').check()
  await box.locator('[name=to]').fill('22:00')
  await button('Save notification settings','বিজ্ঞপ্তি সেটিংস সংরক্ষণ').click()
  await box.getByText(t('Set different start and end times for quiet hours.','নীরব সময়ের শুরু ও শেষ আলাদা দিন।')).waitFor()
  assert.equal(saved,undefined)
  await box.locator('[name=to]').fill('07:00')
  await shot(page,'preferences-'+width)
  await button('Save notification settings','বিজ্ঞপ্তি সেটিংস সংরক্ষণ').click()
  await box.getByText(t('Notification settings saved.','বিজ্ঞপ্তি সেটিংস সংরক্ষিত হয়েছে।')).waitFor()
  assert.deepEqual(saved,{revision:0,choices:{language:t('en','bn'),zone:'Asia/Dhaka',quietFrom:'22:00:00',quietTo:'07:00:00',cadence:'daily',digestHour:8,inboxOff:['videos','news'],email:['deadlines']}})
  conflict=true
  await button('Save notification settings','বিজ্ঞপ্তি সেটিংস সংরক্ষণ').click()
  await box.getByText(t('These settings changed on another device. Reload, then save again.','অন্য ডিভাইসে সেটিংস বদলেছে। আবার লোড করে সংরক্ষণ করুন।')).waitFor()
  settings={...settings,suppressed:'bounce',emailAvailable:true}
  await page.reload()
  assert.ok(await box.locator('[name=email-deadlines]').isChecked())
  await button('Resume email','ইমেইল আবার চালু করুন').click()
  await box.getByText(t('Email delivery resumed.','ইমেইল আবার চালু হয়েছে।')).waitFor()
  assert.equal(await button('Resume email','ইমেইল আবার চালু করুন').count(),0)

  for(const path of ['/me/inbox','/me/settings/notifications']){
    down=true
    await page.goto(base+path)
    await button('Try again','আবার চেষ্টা করুন').waitFor()
    assert.doesNotMatch(await page.locator('body').innerText(),/private diagnostics/)
    down=false
    await button('Try again','আবার চেষ্টা করুন').click()
    await box.locator('select').first().waitFor()
    signedIn=false
    await page.goto(base+path)
    await box.getByRole('alert').getByRole('link').waitFor()
    assert.equal(await box.locator('li,form').count(),0)
    await audit(page)
    signedIn=true
    await page.context().addCookies([{url:base,name:'lm-signed-in',value:'1'}])
  }
  assert.deepEqual(errors,[])
  await page.close()
}

async function visitor(width){
  const {page,errors,t}=await open(width,false)
  const posts=[],urls=[]
  page.on('request',r=>urls.push(r.url()+' '+(r.headers().referer??'')))
  await page.route('**/api/v1/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname
    if(path.endsWith('/csrf'))return route.fulfill({json:{token:'csrf'}})
    if(path.endsWith('/unsubscribe')){assert.equal(req.headers()['x-csrf'],'csrf');posts.push(req.postDataJSON());return route.fulfill({status:204})}
    return route.fulfill({status:401})
  })
  const box=page.locator('.updates'),stop=box.getByRole('button')
  await page.goto(base+'/unsubscribe')
  await stop.click()
  await box.getByRole('alert').waitFor()
  await page.goto('about:blank')
  await page.goto(base+'/unsubscribe#'+token)
  await stop.waitFor()
  await page.waitForTimeout(300)
  assert.equal(posts.length,0,'opening the link must change nothing')
  await audit(page);await shot(page,'unsubscribe-'+width)
  await stop.click()
  await box.getByText(t('Notification email is off. Your inbox still receives updates.','বিজ্ঞপ্তির ইমেইল বন্ধ হয়েছে। ইনবক্সে আপডেট আসতে থাকবে।')).waitFor()
  assert.deepEqual(posts,[{token}])
  assert.ok(!page.url().includes(token)&&!urls.some(u=>u.includes(token)),'token stays out of URLs and referrers')

  assert.deepEqual(errors,[])
  await page.close()
}

async function admin(width){
  const {page,errors,t}=await open(width,false)
  page.on('dialog',d=>d.accept())
  let status=403,sent
  const body=(subject)=>({subject,text:subject+'\n\nOpen page: https://example.test/articles',html:`<!doctype html><html lang="en"><head><title>${subject}</title></head><body><h1>${subject}</h1></body></html>`})
  const log=state=>({items:state&&state!=='bounced'?[]:[{mail:{id:uid(1),state:'bounced',notices:2,attempts:1,created:'2026-12-20T10:00:00Z',finished:'2026-12-20T10:01:00Z',reason:'hard bounce'},member:'m-1234'}],
    more:false,totals:{sent:12,bounced:1},optedIn:7,suppressed:1,optOuts:2})
  await page.route('**/api/v1/**',route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api','')
    if(path.endsWith('/csrf'))return route.fulfill({json:{token:'csrf'}})
    if(!path.startsWith('/v1/notifications/admin'))return route.fulfill({status:401})
    if(status!==200)return route.fulfill({status,json:{}})
    if(path.endsWith('/log'))return route.fulfill({json:log(url.searchParams.get('state'))})
    if(path.endsWith('/templates'))return route.fulfill({json:[{kind:'programme-changed',topic:'programmes'},{kind:'news',topic:'news'}]})
    if(path.includes('/templates/'))return route.fulfill({json:body(path.split('/').at(-1)+' '+url.searchParams.get('language'))})
    if(path.endsWith('/preview')){
      const draft=req.postDataJSON()
      return draft.path.startsWith('/me')?route.fulfill({status:400,json:{}}):route.fulfill({json:{audience:5,emailAudience:3,english:body(draft.english),bangla:body(draft.bangla)}})
    }
    if(req.method()==='POST'){assert.equal(req.headers()['x-csrf'],'csrf');assert.equal(sent,undefined);sent=req.postDataJSON();return route.fulfill({status:204})}
    return route.fulfill({json:sent?[{...sent,state:'queued',reached:0,created:'2026-12-23T10:00:00Z'}]:[]})
  })
  const box=page.locator('.updates')
  await page.goto(base+'/admin/notifications')
  await box.getByRole('alert').waitFor()
  assert.equal(await box.locator('form,li').count(),0)
  await audit(page)
  status=200
  await page.reload()
  await box.getByText('hard bounce').waitFor()
  await box.locator('pre').first().waitFor()
  await box.frameLocator('iframe').first().getByRole('heading',{name:'programme-changed en'}).waitFor()
  await audit(page);await shot(page,'delivery-'+width)
  const selects=box.locator('select')
  await selects.first().selectOption('failed')
  await box.getByText(t('No deliveries match this status.','এই অবস্থায় কিছু নেই।')).waitFor()
  await selects.nth(1).selectOption('news')
  await selects.nth(2).selectOption('bn')
  await box.getByText('news bn',{exact:true}).first().waitFor()
  const fields=box.locator('form input'),submit=box.locator('form button')
  await fields.nth(0).fill('Winter guides');await fields.nth(1).fill('শীতের নির্দেশিকা');await fields.nth(2).fill('/me/files')
  await submit.click()
  await box.getByText(t('Write both languages and choose a public page.','দুই ভাষায় লিখুন ও একটি প্রকাশ্য পাতা দিন।')).waitFor()
  await fields.nth(2).fill('/articles')
  await submit.click()
  await box.locator('form .notice').waitFor()
  assert.equal(sent,undefined,'preview sends nothing')
  await audit(page)
  // Editing after a preview requires a fresh preview.
  await fields.nth(0).fill('Winter guide')
  assert.equal(await box.locator('form .notice').count(),0)
  await submit.click()
  await box.locator('form .notice').waitFor()
  await submit.click()
  await box.getByText(t('News queued.','খবর পাঠানোর তালিকায় যোগ হয়েছে।')).waitFor()
  assert.equal(sent.english,'Winter guide');assert.equal(sent.path,'/articles');assert.match(sent.id,/^[0-9a-f-]{36}$/)
  assert.deepEqual(errors,[])
  await page.close()
}

async function sharing(){
  const {page,errors}=await open(1440)
  const award={id:uid(40),title:'Sample award & more'}
  await page.route('**/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path.includes('/programmes/')||path.includes('/scholarships/'))return route.fulfill({status:404,json:{}})
    return route.fulfill({status:401})
  })
  // The page helper is bundled, so its rules are checked from source with types removed.
  const source=readFileSync(new URL('../web/app/updates/links.ts',import.meta.url),'utf8').replace(/:string/g,'')
  const {whatsapp}=await import('data:text/javascript,'+encodeURIComponent(source))
  for(const path of ['/me/inbox','/me/profile','/admin','/compare?ids=1','/scholarships/'+award.id+'?profile=x','/scholarships/'+award.id+'#token','/certificates/verify/abc','/me/learning/'+award.id,'//evil.test/courses/'+award.id,'/unsubscribe'])
    assert.equal(whatsapp(base,path,'x'),undefined,path)
  for(const path of ['/scholarships/'+award.id,'/programmes/'+award.id,'/courses/'+award.id,'/courses/bundle/'+award.id,'/videos/watch/'+award.id,'/tutorials/'+award.id,'/tutorials/'+award.id+'/'+uid(41),'/articles/bn/'+encodeURIComponent('পড়া')]){
    const url=new URL(whatsapp(base,path,award.title))
    assert.equal(url.origin,'https://wa.me');assert.deepEqual([...url.searchParams.keys()],['text'])
    assert.equal(url.searchParams.get('text'),award.title+'\n'+base+path)
  }
  // No account screen offers sharing.
  for(const path of ['/me/inbox','/me/settings/notifications','/me/saved']){
    await page.goto(base+path)
    assert.equal(await page.locator('a[href*="wa.me"]').count(),0)
  }
  assert.deepEqual(errors,[])
  await page.close()
}

// Real messages rendered by the API test run, opened with every image and network request blocked.
async function messages(){
  const folder=process.env.MAIL_SAMPLES
  if(!folder){console.log('SKIPPED rendered email check, MAIL_SAMPLES is not set');return}
  const page=await browser.newPage({viewport:{width:360,height:800},javaScriptEnabled:true})
  let requests=0
  await page.route('**/*',route=>{requests++;return route.abort()})
  const files=readdirSync(folder).filter(f=>f.endsWith('.html'))
  assert.ok(files.length>=24)
  for(const file of files){
    const html=readFileSync(folder+'/'+file,'utf8')
    await page.setContent(html)
    const text=await page.locator('body').innerText()
    for(const word of ['LogicMaple',await page.locator('h1').innerText()])assert.ok(text.includes(word))
    assert.equal(await page.locator('img,picture,svg,script,link').count(),0)
    assert.ok(await page.locator('a').count()>=3)
    const plain=readFileSync(folder+'/'+file.replace('.html','.txt'),'utf8')
    for(const href of await page.locator('a').evaluateAll(all=>all.map(a=>a.getAttribute('href'))))assert.ok(plain.includes(href),file+' text omits '+href)
    await audit(page)
  }
  assert.equal(requests,0)
  if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/email-360.png',fullPage:true})
  await page.close()
  console.log('Rendered email readable without images, links repeated in plain text, axe passed',files.length)
}

try{
  await Promise.all([sharing(),messages(),...[360,768,1440].map(async width=>{
    await member(width);await visitor(width);await admin(width)
    console.log('Inbox, recovery, preferences, unsubscribe, delivery admin, denial and axe passed',width)
  })])
  console.log('Shared URLs contain public paths only')
}finally{await browser.close()}
