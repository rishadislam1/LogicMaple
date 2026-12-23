import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base='http://127.0.0.1:3032'
const id='31000000-0000-4000-8000-000000000001'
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

const course='32000000-0000-4000-8000-000000000001'
const bundle='32000000-0000-4000-8000-000000000002'
const offer={id:course,title:'Solar design',summary:'Size a rooftop array',subject:'Energy',teacher:'Tutor',bio:'Engineer',edition:3,
  minutes:12,language:'en',level:'beginner',prices:[{currency:'BDT',amount:500}],outcomes:['Size panels'],prerequisites:[],
  faq:[],includes:[],preview:id,outline:[{title:'Basics',lessons:['Sizing']}]}
const draft={...offer,instructor:id,rank:0,sections:[{title:'Basics',lessons:[{id,title:'Sizing',minutes:12,body:'Private workbook',resources:[],video:null}]}]}
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    let member=false,admin=false,submitted
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),p=new URL(req.url()).pathname
      const json=value=>r.fulfill({json:value})
      if(p.endsWith('/courses'))return json([offer,{...offer,id:bundle,title:'Design bundle',preview:null,includes:[course,'second']},{...offer,id:'second',title:'Wind design'}])
      if(p.endsWith('/auth/csrf'))return json({token:'test'})
      if(p.endsWith('/media/video/'+id))return json(clip)
      if(p.includes('/files/')){
        const name=p.split('/').pop()
        return r.fulfill({body:files.get(name),contentType:{jpg:'image/jpeg',ts:'video/mp2t',vtt:'text/vtt',m3u8:'application/vnd.apple.mpegurl'}[name.split('.').pop()]})
      }
      if(member&&p.endsWith('/wishlist'))return json(req.method()==='POST'?[course]:[])
      if(member&&p.endsWith('/content'))return json(draft)
      if(admin&&p.endsWith('/studio/exams')){
        if(req.method()==='POST'){
          const body=req.postDataJSON()
          assert.equal(body.target.lesson,id)
          assert.deepEqual(body.bank.questions[0].key,['four'])
          return json(true)
        }
        return json({admin:true,banks:[],reviews:[],candidates:[]})
      }
      if(admin&&p.endsWith('/studio/progress'))return json([{product:course,title:offer.title,edition:3,learners:2,finished:1,average:75,progress:[50,100]}])
      if(admin&&p.endsWith('/studio')){
        const version={id:course,title:offer.title,revision:3,state:'draft',written:'2026-01-01',feedback:''}
        if(req.method()==='POST'){submitted=req.postDataJSON();return json({...version,revision:4})}
        return json({admin:true,teachers:[{id,name:'Tutor',active:true,revision:1,bio:''}],versions:[version]})
      }
      if(admin&&p.endsWith('/assets'))return json([{id,label:'Solar',kind:'preview'}])
      if(admin&&p.endsWith('/3'))return json(draft)
      return r.fulfill({status:403})
    })
    const audit=async()=>{
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await page.goto(base+'/courses')
    await page.locator('.academy-grid a').first().waitFor()
    await audit()
    await page.getByText('Design bundle',{exact:true}).click()
    await page.getByText('Wind design',{exact:true}).waitFor()
    await page.getByText('Solar design',{exact:true}).click()
    await page.getByText(t('Free preview','ফ্রি প্রিভিউ'),{exact:true}).click()
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    await page.locator('video').evaluate(v=>{v.muted=true;return v.play()})
    await page.waitForFunction(()=>document.querySelector('video').currentTime>.2)
    await page.locator('video').evaluate(v=>v.pause())
    await page.getByText(t('Open enrolled course','ভর্তি হওয়া কোর্স খুলুন')).click()
    await page.locator('.academy>p[role=status]').filter({hasText:/Access|সক্রিয়/}).waitFor()
    assert.equal(await page.getByText('Private workbook').count(),0)
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/academy-'+width+'.png',fullPage:true})
    member=true
    await page.reload()
    await page.locator('.academy button[aria-pressed]').click()
    await page.locator('.academy button[aria-pressed=true]').waitFor()
    await page.getByText(t('Open enrolled course','ভর্তি হওয়া কোর্স খুলুন')).click()
    await page.getByRole('button',{name:/Sizing/}).click()
    await page.getByText('Private workbook').waitFor()
    await page.goto(base+'/studio')
    await page.getByText(/Access denied/).waitFor()
    admin=true
    await page.goto(base+'/admin/learning')
    await page.getByText(t('View completion report','অগ্রগতি প্রতিবেদন')).click()
    await page.getByText(/1\/2 .*75%/).click()
    await page.getByText(/50%, 100%/).waitFor()
    await page.getByText(/Solar design · draft/).click()
    await page.getByText(t('Add section','অংশ যোগ করুন'),{exact:true}).click()
    await page.getByLabel(t('Section title','অংশের নাম'),{exact:true}).last().fill('New section')
    await page.getByText(t('Move up','উপরে'),{exact:true}).last().click()
    await page.getByText(t('Save draft','খসড়া রাখুন'),{exact:true}).click()
    await page.locator('.academy-status').filter({hasText:'draft'}).waitFor()
    assert.equal(submitted.draft.sections[0].title,'New section')
    await page.getByText(t('Assessments and certificates','মূল্যায়ন ও সনদ'),{exact:true}).click()
    const desk=page.locator('.exam-panel')
    await desk.locator('[name=product]').fill(course)
    await desk.locator('[name=lesson]').fill(id)
    await desk.getByLabel(t('Question','প্রশ্ন'),{exact:true}).fill('Two pairs?')
    await desk.getByLabel(t('Choices, one per line','প্রতি লাইনে একটি বিকল্প')).fill('two\nfour')
    await desk.getByLabel(t('Correct answers, one per line','প্রতি লাইনে একটি সঠিক উত্তর')).fill('four')
    await desk.getByLabel(t('Explanation','ব্যাখ্যা')).fill('Two times two.')
    page.once('dialog',d=>d.accept())
    await desk.getByText(t('Publish assessment','মূল্যায়ন প্রকাশ')).click()
    await desk.getByText(t('Saved','সংরক্ষিত'),{exact:true}).waitFor()
    await audit()
    await audit()
    assert.deepEqual(errors,[])
    console.log('Academy preview, denial, bundle, wishlist, lesson, editor and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
