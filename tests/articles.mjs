import assert from 'node:assert/strict'

export const content={language:'en',slug:'first',title:'Notes & evidence',summary:'A study guide',topic:'Research',
  author:{name:'Writer',bio:'Researcher'},series:'Methods',tags:'reading, study',readMinutes:1,blocks:[
    {kind:'paragraph',text:'Plain text'}, {kind:'heading',text:'Resources'}, {kind:'callout',text:'Remember this'},
    {kind:'math',text:'2 + 2 = 4',label:'Two plus two equals four'},
    {kind:'table',label:'Study plan',text:'Week|Task\n1|Read'},
    {kind:'code',text:'<script>alert(1)</script>'},
    {kind:'citation',text:'Official source',url:'https://example.test/'}]}
export const id='a0000000-0000-4000-8000-000000000026'
export const release='2026-01-01T00:00:00Z'
export const entry={...content,id,release,revision:1,minutes:1,author:content.author.name,action:'publish'}
export const reader={edition:{id,revision:1,content,release,action:'publish'},translations:[]}

export async function articles(browser,base,audit,noOverflow){
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(15000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    let access=false,collision=false
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),path=new URL(req.url()).pathname
      const json=value=>r.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'fixture'})
      if(path.endsWith('/cms/access'))return access?json({publish:true}):r.fulfill({status:403})
      if(path.endsWith('/cms')&&req.method()==='POST'){
        assert.equal(req.headers()['x-csrf'],'fixture')
        if(collision)return r.fulfill({status:409})
        const body=req.postDataJSON()
        assert.equal(body.action,'draft')
        return json({...reader.edition,action:'draft',content:body.content})
      }
      if(path.endsWith('/cms'))return json({items:[],more:false})
      if(path.endsWith('/articles'))return json({items:[entry],more:false})
      if(path.endsWith('/read/en/first'))return json(reader)
      return r.fulfill({status:401})
    })
    await page.goto(base+'/articles')
    await page.locator('.story h2 a').waitFor()
    await audit(page);await noOverflow(page)
    await page.locator('.story h2 a').click()
    await page.locator('.reading table').waitFor()
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    assert.equal(await page.locator('.reading script').count(),0)
    assert.equal(await page.locator('.reading code').textContent(),content.blocks[5].text)
    await audit(page);await noOverflow(page)
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.articles button:visible').count(),0)
    await page.emulateMedia({media:'screen'})
    await page.goto(base+'/admin/content/articles')
    await page.getByText(t('Editorial access required','সম্পাদনার অনুমতি প্রয়োজন')).waitFor()
    access=true
    await page.reload()
    const title=page.getByLabel(t('Title','শিরোনাম'),{exact:true})
    await title.fill('Draft')
    await page.getByText(/Saved revision|সংরক্ষিত সংস্করণ/).waitFor()
    collision=true
    await title.fill('Local changes')
    await page.getByText(/Conflict|সংঘাত/).waitFor()
    assert.equal(await title.inputValue(),'Local changes')
    await audit(page);await noOverflow(page)
    await page.close()
  }
  console.log('Article index, blocks, print, CMS denial, autosave, conflict retention and axe passed')
}
