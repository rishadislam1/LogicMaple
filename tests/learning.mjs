import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:3033'
const id=randomUUID(),first=randomUUID(),second=randomUUID()
const path=base+'/me/learning'
const browser=await chromium.launch({channel:'chrome'})
try{
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(12000)
    const bn=width===768
    const t=(a,b)=>bn?b:a
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const card={id,title:'Drawing with light',edition:3,latest:3,revision:0,completed:0,total:2,resume:first,zone:'UTC'}
    const course={title:card.title,summary:'Learn to use shadows.',prerequisites:['Pencil'],sections:[{title:'Form',
      lessons:[{id:first,title:'Value',body:'Sketch a tonal scale.',minutes:4,resources:[]},
        {id:second,title:'Shade',body:'Read the chapter.',book:id,minutes:8,resources:[]}]}]}
    const notes={},finished=[]
    let revoked=false
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),url=new URL(req.url())
      const json=value=>r.fulfill({json:value})
      if(url.pathname.endsWith('/auth/csrf'))return json({token:'test'})
      if(url.pathname.includes('/courses/exams/'))return r.fulfill({status:404})
      if(!url.pathname.includes('/courses/learning'))return r.fulfill({status:401})
      if(revoked||url.searchParams.get('lesson')===second&&!finished.length)return r.fulfill({status:403})
      if(url.pathname.endsWith('/learning'))return json([card])
      if(req.method()==='POST'){
        const input=req.postDataJSON()
        assert.equal(req.headers()['x-csrf'],'test')
        if(input.revision!==card.revision)return r.fulfill({status:409})
        card.revision++
        if(input.action==='note')notes[input.lesson]=input.note
        if(input.action==='complete'){finished.push(input.lesson);card.completed++;card.resume=second}
        if(input.action==='schedule'){card.due=input.due;card.zone=input.zone}
      }
      return json({card,course,notes,finished})
    })
    async function audit(){
      assert.equal(await page.locator('.enrolled-study').evaluate(el=>getComputedStyle(el,'::before').content),'none')
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    const button=(a,b)=>page.getByRole('button',{name:t(a,b),exact:true})
    await page.goto(path+'/'+id+'/'+second)
    await page.locator('.academy a[href="/auth/sign-in"]').waitFor()
    assert.equal(await page.getByText('Read the chapter.').count(),0)
    await page.goto(path)
    await page.getByText(card.title,{exact:true}).waitFor()
    await audit()
    await page.getByText(card.title,{exact:true}).click()
    await page.locator('.enrolled-study input').fill('2027-02-01T10:00')
    await button('Set inbox reminder','রিমাইন্ডার দিন').click()
    await button('Cancel reminder','বাতিল').waitFor()
    await audit()
    await page.locator('.enrolled-study article a').first().click()
    await page.locator('.enrolled-study textarea').fill('Study notes')
    await button('Save notes','নোট সংরক্ষণ').press('Enter')
    await page.getByText(t('Saved','সংরক্ষিত'),{exact:true}).waitFor()
    assert.equal(notes[first],'Study notes')
    await audit()
    card.revision++
    await button('Mark complete','সম্পন্ন করুন').click()
    await button('Reload','আবার লোড করুন').click()
    await button('Mark complete','সম্পন্ন করুন').click()
    await page.locator('.enrolled-study article a[href="'+path.slice(base.length)+'/'+id+'/'+second+'"]').click()
    await page.locator('.enrolled-study a[href="/tutorials/'+id+'"]').waitFor()
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/lesson-'+width+'.png',fullPage:true})
    await button('Mark complete','সম্পন্ন করুন').click()
    await page.locator('.study-count').filter({hasText:'2 / 2'}).waitFor()
    revoked=true
    await page.reload()
    await page.locator('.academy a[href="/auth/sign-in"]').waitFor()
    assert.deepEqual(errors,[])
    console.log('Learning, notes, schedule, stale revision, completion, denial and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
