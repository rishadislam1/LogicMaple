import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'
import {randomUUID} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'

const base='http://127.0.0.1:3037'
const browser=await chromium.launch({channel:'chrome'})
const links=new Set(['/','/compare','/universities','/programmes','/me/videos','/me/settings/notifications','/me/inbox','/unsubscribe','/tools/eligibility','/me','/deadlines','/me/videos','/auth/sign-in','/policies/privacy','/policies/terms','/policies/refunds','/policies/accessibility','/about','/faq','/help','/contact','/policies','/stories','/report','/articles','/videos','/tutorials','/courses','/countries','/scholarships'])
for(const action of ['register','sign-in','recover','reset','verify','mfa','recovery','expired','resend'])links.add('/auth/'+action)
for(const file of readdirSync('../web/app',{recursive:true}).filter(x=>x.endsWith('.tsx')&&!x.startsWith('admin'))){
  for(const [,href] of readFileSync('../web/app/'+file,'utf8').matchAll(/href="(\/[^"]*)"/g))if(!href.startsWith('/admin')&&href!=='/articles/rss.xml')links.add(href) // Covered with a running feed fixture in article-ssr.mjs
}
try{
 for(const width of [360,768,1440])for(const dark of [false,true]){
  const page=await browser.newPage({viewport:{width,height:900}})
  page.setDefaultTimeout(9000)
  const bn=dark
  await page.context().addCookies([{url:base,name:'lm-language',value:bn?'bn':'en'},{url:base,name:'lm-theme',value:dark?'dark':'light'}])
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let signed=false,returning=false,admin=false,menu=false
  const tickets=[]
  await page.route('**/api/v1/**',route=>{
    const req=route.request(),p=new URL(req.url()).pathname.slice(7)
    const json=value=>route.fulfill({json:value})
    const deny=()=>route.fulfill({status:401,json:{}})
    const post=req.method()==='POST'
    if(p==='/auth/csrf')return json({token:'csrf'})
    if(p==='/navigation'){
      if(!signed)return deny()
      if(post)menu=true
      return json({version:menu?1:0,header:['search','me'],footer:['help','policies','contact','faq','about']})
    }
    if(!signed)return deny()
    if(p==='/auth/me')return json({displayName:'Sam'})
    if(p==='/admissions/saved')return json({list:{choices:returning?[{target:{kind:'programme',key:'Maths'}}]:[],searches:[]}})
    if(p==='/admissions/deadlines')return json({items:returning?[{tracked:true,details:{title:'Autumn intake',zone:'UTC'},instant:'2099-01-01T00:00:00Z',written:'1 Jan 2099'}]:[]})
    if(p==='/admissions/applications')return json(returning?[{plan:{details:{target:'Physics',status:'draft'}}}]:[])
    if(p==='/courses/learning')return json(returning?[{title:'Statistics',completed:1,total:5}]:[])
    if(p==='/me/reading')return json({library:{history:returning?[{item:{title:'Chapter one',percent:20}}]:[]}})
    if(p==='/videos')return json({videos:[{id:'v',visible:true,title:'Lecture one'}]})
    if(p==='/videos/me')return json({preferences:{history:returning?['v']:[]}})
    if(p==='/notifications')return json({items:returning?[{title:'Study reminder',read:false}]:[]})
    if(p==='/admin/support'&&!admin)return deny()
    if(p.endsWith('/support')){
      if(post){
        const body=req.postDataJSON()
        assert.equal(req.headers()['x-csrf'],'csrf')
        const ticket=tickets[0]??{subject:body.subject,id:randomUUID(),messages:[],version:0}
        ticket.version++
        ticket.status=body.resolve?'resolved':'open'
        ticket.messages.push({time:new Date().toISOString(),staff:admin,text:body.message})
        tickets[0]=ticket
        return json(ticket)
      }
      return json(tickets)
    }
    return deny()
  })
  const main=page.locator('main')
  const audit=async()=>{
    await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
    const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]))
    assert.deepEqual(result,[],page.url()+' '+JSON.stringify(result))
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url())
    if(!page.url().includes('/admin'))for(const path of await page.locator('a[href^="/"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))))links.add(path)
  }
  await page.goto(base+'/help')
  await page.locator('header a[href="/auth/sign-in"]').first().waitFor({state:'attached'})
  if(width===360){
    await page.locator('.menu').click()
    await page.locator('dialog a[href="/help"]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({state:'hidden'})
  }
  await main.locator('input').fill('nothingzzzz')
  await main.getByText(/No matches|কিছু পাওয়া/).waitFor()
  await audit()
  await main.locator('button').click()
  assert(await main.locator('article').count()>0)
  await page.goto(base+'/me')
  await main.locator('a[href="/auth/sign-in"]').waitFor()
  signed=true
  await page.reload()
  await main.getByText(/first programme|প্রোগ্রাম খুঁজুন/).waitFor()
  await audit()
  returning=true
  await main.locator('button').click()
  await main.getByText(/Autumn intake/).waitFor()
  for(const text of ['Maths','Physics','Statistics','Chapter one','Lecture one','Study reminder'])assert((await main.innerText()).includes(text),text)
  await audit()
  await page.screenshot({path:'../../.local/site40-'+width+'-'+dark+'.png',fullPage:true})
  await page.goto(base+'/me/support')
  await main.locator('[name=subject]').fill('Account issue')
  await main.locator('textarea').fill('Please help')
  await main.locator('form button').click()
  await main.locator('[role=status]').filter({hasText:'Account issue'}).waitFor()
  await audit()
  await page.goto(base+'/admin/support')
  await main.locator('a[href="/auth/sign-in"]').waitFor()
  admin=true
  await page.reload()
  await main.locator('summary').click()
  await main.locator('details button').last().click()
  await main.getByText(/Navigation published|নেভিগেশন প্রকাশিত/).waitFor()
  assert(menu)
  await main.locator('textarea').fill('Help provided')
  await main.locator('[name=resolve]').check()
  await main.locator('form button').click()
  await main.getByText(/Account issue · (Resolved|সমাধান)/).first().waitFor()
  await audit()
  assert.deepEqual(errors,[])
  console.log('Dashboard, tickets, menu, help and axe passed',width,dark)
  await page.close()
 }
 const ctx=await browser.newContext()
 const failures=[]
 for(const href of [...links].filter(href=>!href.startsWith('/api/'))){ // API downloads need the service, not a page
   const res=await ctx.request.get(base+href,{timeout:15000})
   if(res.status()>=400)failures.push([href,res.status()])
 }
 assert.deepEqual(failures,[])
 console.log(links.size,'public and account links resolved')

}finally{await browser.close()}
