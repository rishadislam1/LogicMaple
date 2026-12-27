// Visits every page route as a signed-out guest and as a member who is refused, then checks the brand in both themes.
import assert from 'node:assert/strict'
import {readdirSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {chromium} from 'playwright-core'

const base=process.env.AUDIT_BASE??'http://127.0.0.1:3000'
const axe=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const id='11111111-1111-4111-8111-111111111111'
const samples={'[language]':'en','[slug]':'sample','[action]':'sign-in','[token]':id,'[code]':'DE','[section]':'countries','[id]':id,'[kind]':'websites'}

function routes(folder='web/app',path=''){
  return readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
    if(entry.isDirectory())return routes(`${folder}/${entry.name}`,entry.name.startsWith('[[')?path:`${path}/${samples[entry.name]??entry.name}`)
    return entry.name==='page.tsx'?[path||'/']:[]
  })
}
const pages=[...new Set(routes())].sort()

// A button must do something: a click handler, a form to submit, or a parent that handles the click.
const deadButtons=()=>[...document.querySelectorAll('button:not([disabled])')].filter(button=>{
  if(button.type!=='button'&&button.closest('form'))return false
  for(let node=button;node&&node!==document.body;node=node.parentElement){
    const key=Object.keys(node).find(name=>name.startsWith('__reactProps'))
    const props=key?node[key]:{}
    if(props.onClick||props.onPointerDown||props.onMouseDown||props.onKeyDown)return false
  }
  return true
}).map(button=>button.outerHTML.slice(0,120))

const browser=await chromium.launch({channel:'chrome'})
const problems=[]
const findings=[]
const links=new Map()
try{
  for(const [who,status] of [['guest',401],['refused member',403]]){
    const context=await browser.newContext({viewport:{width:360,height:800},reducedMotion:'reduce'})
    if(status===403)await context.addCookies([{url:base,name:'lm-signed-in',value:'1'}])
    await context.route('**/api/v1/**',route=>route.fulfill({status:new URL(route.request().url()).pathname.endsWith('/auth/csrf')?200:status,json:{token:'audit'}}))
    await context.route('**/hubs/**',route=>route.abort())
    const page=await context.newPage()
    page.setDefaultTimeout(15000)
    for(const path of pages){
      const errors=[]
      const listen=error=>errors.push(error.message)
      page.on('pageerror',listen)
      const fail=text=>problems.push(`${who} ${path}: ${text}`)
      const response=await page.goto(base+path,{waitUntil:'networkidle'}).catch(error=>(fail(error.message.split('\n')[0]),null))
      if(response){
        if(response.status()>=500)fail(`status ${response.status()}`)
        await page.waitForTimeout(150)
        const text=(await page.locator('body').innerText()).trim()
        if(text.length<40)fail('blank page')
        const wide=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
        if(wide>1)fail(`scrolls sideways by ${wide}px`)
        for(const dead of await page.evaluate(deadButtons))fail(`button without an action ${dead}`)
        for(const href of await page.locator('a').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))){
          if(href===null||href===''||href==='#'||href.startsWith('javascript:'))fail(`placeholder link ${href}`)
          else if(href.startsWith('/')&&!href.startsWith('//')&&!href.startsWith('/api/')&&!href.endsWith('/rss.xml')) // The feed needs the service; article-ssr covers it.
            links.set(href.split('#')[0]||'/',path)
        }
        await page.addScriptTag({path:axe})
        const result=await page.evaluate(()=>window.axe.run(document,{resultTypes:['violations']}))
        for(const violation of result.violations){
          findings.push({who,path,rule:violation.id,impact:violation.impact,nodes:violation.nodes.length})
          if(['serious','critical'].includes(violation.impact))fail(`accessibility ${violation.id} ${violation.nodes[0].target.join(' ')}`)
        }
      }
      for(const error of errors)fail(`script error ${error}`)
      page.off('pageerror',listen)
    }
    await context.close()
  }

  const request=await browser.newContext()
  const known=new Set(pages)
  for(const [href,from] of links){
    const path=href.split('?')[0]
    if(known.has(path))continue
    const status=(await request.request.get(base+href,{timeout:20000})).status()
    if(status>=400)problems.push(`${from}: broken link ${href} (${status})`)
  }
  await request.close()

  // Brand: artwork proportions, naming and clipping, the compact name, and every theme colour pair.
  const ratio=(a,b)=>{
    const light=colour=>{
      let hex=colour.replace('#','')
      if(hex.length===3)hex=[...hex].map(c=>c+c).join('')
      assert.match(hex,/^[0-9a-f]{6}$/i,`unreadable colour ${colour}`)
      const [r,g,bl]=hex.match(/../g).map(part=>parseInt(part,16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4)
      return .2126*r+.7152*g+.0722*bl
    }
    const [hi,lo]=[light(a),light(b)].sort((x,y)=>y-x)
    return (hi+.05)/(lo+.05)
  }
  const pairs=[['text','canvas',4.5],['text','surface',4.5],['muted','canvas',4.5],['muted','surface',4.5],['link','canvas',4.5],['link','surface',4.5],
    ['on-action','action',4.5],['on-action','action-hover',4.5],['focus','canvas',3],['focus','surface',3]]
  const colours=[]
  for(const theme of ['light','dark'])for(const width of [360,1280]){
    const context=await browser.newContext({viewport:{width,height:900}})
    await context.addCookies([{url:base,name:'lm-theme',value:theme}])
    await context.route('**/api/v1/**',route=>route.fulfill({status:401,json:{}}))
    const page=await context.newPage()
    await page.goto(base+'/about',{waitUntil:'networkidle'})
    const where=`brand ${theme} ${width}`
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme)
    if(width===1280){
      const values=await page.evaluate(names=>Object.fromEntries(names.map(name=>[name,getComputedStyle(document.documentElement).getPropertyValue('--lm-'+name).trim()])),[...new Set(pairs.flatMap(p=>p.slice(0,2)))])
      for(const [front,back,minimum] of pairs){
        const value=ratio(values[front],values[back])
        colours.push({theme,pair:`${front} on ${back}`,ratio:Math.round(value*100)/100,minimum})
        if(value<minimum)problems.push(`${where}: ${front} on ${back} is ${value.toFixed(2)}, needs ${minimum}`)
      }
    }
    for(const name of await page.locator('a:has(> .wordmark)').all()){
      if(!await name.isVisible())continue
      if(!(await name.getAttribute('aria-label'))?.startsWith('LogicMaple'))problems.push(`${where}: compact name link has no accessible name`)
      if(await name.locator('.wordmark').evaluate(el=>el.scrollWidth>el.clientWidth+1||el.getBoundingClientRect().right>innerWidth+1))problems.push(`${where}: compact name is clipped`)
    }
    const images=page.locator('img[src*="LogicMaple"]')
    let seen=0
    for(const image of await images.all()){
      if(!await image.isVisible())continue
      seen++
      const box=await image.evaluate(el=>{
        const r=el.getBoundingClientRect()
        return {natural:el.naturalWidth/el.naturalHeight,drawn:r.width/r.height,fit:getComputedStyle(el).objectFit,left:r.left,right:r.right,view:innerWidth,alt:el.getAttribute('alt'),
          named:!!el.closest('a[aria-label]'),src:el.getAttribute('src')}
      })
      if(!['contain','scale-down'].includes(box.fit)&&Math.abs(box.drawn/box.natural-1)>.02)problems.push(`${where}: logo is stretched (${box.drawn.toFixed(2)} drawn, ${box.natural.toFixed(2)} natural)`)
      if(box.left<-1||box.right>box.view+1)problems.push(`${where}: logo is clipped`)
      if(!box.alt&&!box.named)problems.push(`${where}: logo has no accessible name`)
      if(!box.src.includes(theme==='light'?'LogicMaple-3D':'LogicMaple-2D'))problems.push(`${where}: wrong artwork for the theme`)
    }
    if(width===1280&&!seen)problems.push(`${where}: no logo artwork found`)
    await page.addScriptTag({path:axe})
    const contrast=await page.evaluate(()=>window.axe.run(document,{runOnly:['color-contrast']}))
    for(const violation of contrast.violations)problems.push(`${where}: rendered contrast ${violation.nodes[0].target.join(' ')}`)
    await context.close()
  }
  if(process.env.AUDIT_OUTPUT)writeFileSync(process.env.AUDIT_OUTPUT,JSON.stringify({pages,findings,colours,problems},null,1))
}finally{await browser.close()}
assert.deepEqual(problems,[],problems.join('\n'))
console.log(`${pages.length} routes audited as guest and refused member; brand checks passed`)
