import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {chromium} from 'playwright-core'

// Start the site with PROGRAMME_API_ORIGIN=http://127.0.0.1:3199 and PUBLIC_SITE_ORIGIN=https://example.test.
const base=process.env.DISCOVERY_BASE??'http://127.0.0.1:3000',site='https://example.test'
const id='11111111-1111-4111-8111-111111111111'
let title='First title'
const released='2026-12-01T00:00:00Z'
const article=()=>({id,revision:1,language:'en',slug:'new-slug',title,summary:'Summary <script>',author:'Writer',topic:'study',tags:[],series:null,minutes:3,release:released,action:'publish'})
const content=()=>({language:'en',slug:'new-slug',title,summary:'Summary <script>',author:{name:'Writer',bio:''},topic:'study',tags:'',series:'',blocks:[],readMinutes:3})
const api=createServer((request,response)=>{
  const url=new URL(request.url,'http://api')
  const json=value=>{response.setHeader('content-type','application/json');response.end(JSON.stringify(value))}
  if(url.pathname==='/v1/articles')return json({items:[article()],more:false})
  if(url.pathname.startsWith('/v1/articles/read/en/'))return json({edition:{id,revision:1,content:content(),release:released,action:'publish',written:released,family:id},translations:[],position:null})
  if(url.pathname==='/v1/catalogue/destinations')return json({items:[{code:'DE',coverage:'verified'},{code:'FR',coverage:'unverified'}],next:null})
  response.statusCode=404;response.end()
})
await new Promise(done=>api.listen(3199,'127.0.0.1',done))
const get=(path,options)=>fetch(base+path,{redirect:'manual',...options})
try{
  // Locale routing: same entity, correct language, canonical and alternates.
  const bn=await get('/bn/about')
  assert.equal(bn.status,200)
  assert.match(await bn.text(),/<html lang="bn"/)
  assert.match(bn.headers.get('set-cookie'),/lm-language=bn/)
  assert.equal(bn.headers.get('link'),`<${site}/bn/about>; rel="canonical", <${site}/about>; rel="alternate"; hreflang="en", <${site}/bn/about>; rel="alternate"; hreflang="bn", <${site}/about>; rel="alternate"; hreflang="x-default"`)
  assert.match(await (await get('/about')).text(),/<html lang="en"/)
  const english=await get('/en/about')
  assert.equal(english.status,308);assert.match(english.headers.get('location'),/\/about$/)
  const hidden=await get('/bn/me/orders')
  assert.equal(hidden.status,308);assert.match(hidden.headers.get('location'),/\/me\/orders$/)

  // Private screens and filtered listings stay out of search engines.
  for(const path of ['/me/orders','/me/licences','/me/projects/quotes','/me/projects/workspace','/admin','/cart','/checkout','/saved'])
    assert.equal((await get(path)).headers.get('x-robots-tag'),'noindex, nofollow',path)
  for(const path of ['/search','/scholarships?provider=x','/store/tools?os=windows'])
    assert.equal((await get(path)).headers.get('x-robots-tag'),'noindex, follow',path)
  assert.equal((await get('/store/tools')).headers.get('x-robots-tag'),null)

  const robots=await (await get('/robots.txt')).text()
  for(const path of ['/me','/admin','/cart','/checkout'])assert(robots.includes('Disallow: '+path),path)
  assert(robots.includes(`Sitemap: ${site}/sitemap.xml`))
  const map=await (await get('/sitemap.xml')).text()
  assert(map.includes(`<loc>${site}/articles/en/new-slug</loc>`))
  assert(map.includes(`<loc>${site}/countries/DE/guide</loc>`))
  assert(!map.includes('/countries/FR/'),'unverified destination listed')
  for(const path of ['/me','/admin','/cart','/checkout','/saved','/services/request','/certificates'])
    assert(!map.includes(`<loc>${site}${path}`),'private path in sitemap: '+path)

  // An old slug redirects, structured data is valid, and a correction shows on the next request.
  const moved=await get('/articles/en/old-slug')
  assert.equal(moved.status,308);assert.equal(moved.headers.get('location'),'/articles/en/new-slug')
  const data=async()=>{const response=await get('/articles/en/new-slug')
    assert.equal(response.status,200)
    const html=await response.text()
    return JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1])}
  assert.deepEqual([(await data()).headline,(await data()).description],['First title','Summary <script>'])
  title='Corrected title'
  assert.equal((await data()).headline,'Corrected title')
  assert((await (await get('/articles/rss.xml')).text()).includes('Corrected title'))

  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:360,height:800}})
    const scripts=[],images=[],errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{const type=r.request().resourceType()
      if(type==='script')scripts.push(r.text().catch(()=>''));if(type==='image')images.push(r.url())})
    await page.route('**/api/v1/**',r=>r.fulfill({status:401,json:{}}))
    await page.route('**/hubs/**',r=>r.abort())
    for(const path of ['/cart','/checkout'])await page.goto(base+path,{waitUntil:'networkidle'})
    assert(!(await Promise.all(scripts)).some(x=>x.includes('THREE.WebGLRenderer')),'Three.js loaded on checkout')

    // Switching language keeps the entity and query, without a page load.
    await page.goto(base+'/about?from=test',{waitUntil:'networkidle'})
    await page.evaluate(()=>window.marker=1)
    await page.getByRole('button',{name:/preferences|language/i}).first().click()
    await page.locator('select[name="language"]').selectOption('bn')
    await page.getByRole('button',{name:/save/i}).click()
    await page.waitForURL(base+'/bn/about?from=test')
    assert.equal(await page.evaluate(()=>[window.marker,document.documentElement.lang].join()),'1,bn')
    assert.match(await page.evaluate(()=>getComputedStyle(document.body).fontFamily),/Noto Sans Bengali/)
    assert(await page.evaluate(async()=>{await document.fonts.ready;return document.fonts.check('16px "Noto Sans Bengali Variable"','বাংলা')}))

    // Images reserve their space, and only the artwork for the current theme is fetched.
    images.length=0
    await page.setViewportSize({width:1440,height:900})
    await page.goto(base+'/',{waitUntil:'networkidle'})
    assert(await page.evaluate(()=>[...document.images].every(i=>i.getAttribute('width')&&i.getAttribute('height'))),'image without dimensions')
    const logos=images.filter(x=>/LogicMaple-(2D|3D)/.test(x))
    assert.equal(new Set(logos.map(x=>/LogicMaple-(2D|3D)/.exec(x)[1])).size,1,'both theme artworks downloaded')
    assert.equal(logos.length,new Set(logos).size,'artwork downloaded twice')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}finally{api.close()}
