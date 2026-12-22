import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright-core'

// Exercise the actual component without registering a lesson route in the application.
const bundle=await build({
  configFile:false,logLevel:'error',resolve:{dedupe:['react','react-dom']},
  plugins:[{
    name:'lesson-fixture',enforce:'pre',
    resolveId(source){
      if(['lesson-fixture','next/navigation','../store'].includes(source))return '\0'+source
    },
    load(id){
      if(id==='\0next/navigation')return 'export const useRouter=()=>({prefetch:href=>window.requests.push(href),push:href=>window.turns.push(href)})'
      if(id==='\0../store')return "export const useSettings=()=>({language:'en'})"
      if(id==='\0lesson-fixture')return `
        import {createElement} from 'react'
        import {createRoot} from 'react-dom/client'
        import {Folio} from '/web/app/reader/folio.tsx'
        window.requests=[]
        window.turns=[]
        createRoot(document.body).render(createElement(Folio,{
          title:'Text lesson',page:2,total:3,
          previous:{allowed:true,href:'/previous'},
          next:{allowed:false}
        },createElement('p',null,'Available text')))
      `
    }
  }],
  build:{write:false,minify:false,rolldownOptions:{input:'lesson-fixture',output:{format:'es'}}}
})
const js=bundle.output.find(chunk=>chunk.isEntry).code
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.on('pageerror',e=>console.error(e.message))
  await page.route('http://localhost/lesson',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto('http://localhost/lesson')
  await page.addScriptTag({type:'module',content:js})
  await page.getByText('Locked lesson').waitFor({timeout:5000})
  await page.waitForFunction(()=>window.requests?.length)
  await page.locator('.folio').press('ArrowRight')
  assert.deepEqual(await page.evaluate(()=>window.requests),['/previous'])
  assert.deepEqual(await page.evaluate(()=>window.turns),[])
  assert.equal(await page.locator('[data-turn="1"]').count(),0)
  console.log('Locked lesson has no link, prefetch or navigation')
}finally{await browser.close()}
