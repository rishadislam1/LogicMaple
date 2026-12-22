import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright-core'

const bundle=await build({
  configFile:false,logLevel:'error',resolve:{dedupe:['react','react-dom']},
  plugins:[{
    name:'embed-fixture',enforce:'pre',
    resolveId(source){
      if(['embed-fixture','../../store'].includes(source))return '\0'+source
    },
    load(id){
      if(id==='\0../../store')return "export const useSettings=()=>({language:'en'})"
      if(id==='\0embed-fixture')return `
        import {createElement as h} from 'react'
        import {createRoot} from 'react-dom/client'
        import {ExternalVideo} from '/web/app/media/player/player.tsx'
        createRoot(document.body).render(h('main',null,
          h(ExternalVideo,{youtubeId:'MockVideo01',permitted:false,title:'Denied'}),
          h(ExternalVideo,{youtubeId:'../invalid',permitted:true,title:'Invalid'}),
          h(ExternalVideo,{youtubeId:'MockVideo02',permitted:true,title:'Allowed'})))
      `
    }
  }],
  build:{write:false,minify:false,rolldownOptions:{input:'embed-fixture',output:{format:'es'}}}
})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  page.setDefaultTimeout(6000)
  const requests=[]
  await page.route('**/*',r=>{
    requests.push(r.request().url())
    return r.abort()
  })
  await page.setContent('<!doctype html><body></body>')
  await page.addScriptTag({type:'module',content:bundle.output.find(x=>x.isEntry).code})
  await page.getByRole('button').waitFor()
  assert.equal(await page.getByText('Video unavailable').count(),2)
  assert.equal(await page.locator('iframe').count(),0)
  assert.deepEqual(requests,[])
  await Promise.all([page.waitForRequest('https://www.youtube-nocookie.com/**'),page.getByRole('button').click()])
  assert.deepEqual(requests,['https://www.youtube-nocookie.com/embed/MockVideo02'])
  console.log('Invalid ID and withheld rights denied. Consent required. All third-party requests intercepted.')
}finally{await browser.close()}
