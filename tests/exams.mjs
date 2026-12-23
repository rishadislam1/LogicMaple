import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'

const base='http://127.0.0.1:3033'
const id=randomUUID(),lesson=randomUUID(),token=randomUUID()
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
    const card={id,title:'Drawing with light',edition:3,latest:3,revision:1,completed:0,total:1,resume:lesson,zone:'UTC'}
    const course={title:card.title,summary:'Learn to use shadows.',prerequisites:[],sections:[{title:'Form',
      lessons:[{id:lesson,title:'Value',body:'Sketch a tonal scale.',minutes:4,resources:[]}]}]}
    const exam={number:0,revision:0,state:'ready',questions:[],answers:[],limit:2,minutes:10,pass:80,rubric:'',assignment:''}
    const award={title:card.title,token,issued:'2026-12-23T10:00:00Z',edition:3,shared:false,revoked:false}
    let saves=0
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'csrf'})
      if(req.method()==='POST')assert.equal(req.headers()['x-csrf'],'csrf')
      if(path.includes('/exams/'))return json(exam)
      if(path.endsWith('/exams')){
        const input=req.postDataJSON()
        assert.equal(input.revision,exam.revision++)
        if(input.action==='start')Object.assign(exam,{number:1,state:'active',until:'2030-01-01T10:00:00Z',questions:[{prompt:'Two plus two',kind:'short',choices:[]}],answers:[[]]})
        else{
          assert.deepEqual(input.answers,[['4']])
          exam.answers=input.answers
          if(input.action==='save')saves++
          if(input.action==='submit'){exam.score=100;exam.state='passed';exam.questions[0].explanation='Two pairs make four.'}
        }
        return json(exam)
      }
      if(path.includes('/courses/learning/')){
        if(req.method()==='POST'){assert.equal(exam.state,'passed');card.completed=1}
        return json({card,course,notes:{},finished:card.completed?[lesson]:[]})
      }
      if(path.endsWith('/certificates')){
        const input=req.postDataJSON()
        if(input.action==='share')award.shared=true
        return json(award)
      }
      if(path.endsWith('/verify/'+token))return json({status:award.revoked?'revoked':'valid',title:award.revoked?null:card.title,issued:award.issued})
      return route.fulfill({status:401})
    })
    async function audit(){
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      assert.deepEqual(await page.evaluate(async()=>(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])),[])
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    const button=(a,b)=>page.getByRole('button',{name:t(a,b),exact:true})
    await page.goto(base+'/me/learning/'+id+'/'+lesson)
    await button('Start attempt','শুরু করুন').click()
    await page.getByLabel('Two plus two',{exact:true}).fill('4')
    await page.waitForResponse(r=>r.url().endsWith('/courses/exams'))
    assert.equal(saves,1)
    await audit()
    await button('Submit for grading','জমা দিন').click()
    await page.getByText('Two pairs make four.').waitFor()
    await button('Mark complete','সম্পন্ন করুন').click()
    await page.locator('.study-count').filter({hasText:'1 / 1'}).waitFor()
    await page.goto(base+'/me/learning/'+id)
    await button('View certificate','সনদ দেখুন').click()
    assert.equal(await page.locator('.completion-paper a').count(),0)
    await button('Share course title and date by link','লিংকে শিরোনাম ও তারিখ শেয়ার করুন').click()
    const link=page.locator('.completion-paper a')
    await link.waitFor()
    await audit()
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.completion-paper').isVisible(),true)
    assert.equal(await page.locator('.study-count').isVisible(),false)
    const pdf=await page.pdf({format:'A4',printBackground:true})
    assert.ok(pdf.length>5000)
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1)
    await page.emulateMedia({media:'screen'})
    await link.click()
    await page.getByText(t('Valid','বৈধ'),{exact:true}).waitFor()
    await audit()
    if(process.env.LM_SCREENSHOTS)await page.screenshot({path:process.env.LM_SCREENSHOTS+'/verify-'+width+'.png',fullPage:true})
    award.revoked=true
    await page.reload()
    await page.getByText(t('Revoked','বাতিল'),{exact:true}).waitFor()
    assert.equal(await page.getByText(card.title).count(),0)
    assert.deepEqual(errors,[])
    console.log('Autosave, submission, private award, sharing, single-page print, verification, revocation and axe passed',width)
    await page.close()
  }
}finally{await browser.close()}
