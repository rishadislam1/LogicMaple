import assert from 'node:assert/strict'

export async function planner(browser,base,audit,noOverflow){
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(10000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const id='a0000000-0000-4000-8000-000000000025'
    const route='/v1/admissions/applications'
    let allowed=false,plans=[]
    page.on('dialog',d=>void d.accept())
    await page.route('**/api/v1/**',r=>{
      const req=r.request(),path=new URL(req.url()).pathname.slice(4)
      const json=value=>r.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'fixture'})
      if(!allowed)return r.fulfill({status:401})
      if(path===route+'/vault')return json([{id,name:'record.pdf'}])
      if(path==='/v1/admissions/programmes')return json({items:[{id,title:'Science',year:2028}]})
      if(path==='/v1/admissions/programmes/'+id)return json({programme:{id},draft:{title:'Science',intakes:[
        {name:'Fall',rounds:[{id,name:'First',portal:'https://example.test/',deadline:{wording:'Rolling'}}]}]}})
      if(req.method()==='GET')return path===route?json(plans):r.fulfill({status:401})
      assert.equal(req.headers()['x-csrf'],'fixture')
      if(req.method()==='DELETE'){plans=[];return r.fulfill({status:204})}
      const {details}=req.postDataJSON()
      assert.equal(details.notes,'private text')
      assert.equal(details.steps[0].document,id)
      plans=[{id,version:1,plan:{details,history:[{at:'2026-01-01T00:00:00Z',status:'planning'}]},unavailable:[]}]
      return json(id)
    })
    await page.goto(base+'/me/applications')
    await page.locator('.planner a[href="/auth/sign-in"]').waitFor()
    assert.equal(await page.locator('.planner a[download]').count(),4)
    allowed=true
    await page.reload()
    await page.locator('.plan-search summary').click()
    await page.locator('.plan-search input').fill('Science')
    await page.getByText(t('Find programmes','প্রোগ্রাম খুঁজুন'),{exact:true}).click()
    await page.locator('.plan-search button').filter({hasText:'Science'}).click()
    await page.locator('.plan-search button').filter({hasText:'Fall'}).click()
    await page.locator('.planner textarea').last().fill('private text')
    await page.getByText(t('+ Document','+ নথি'),{exact:true}).click()
    await page.locator('.planner fieldset fieldset input').first().fill('Transcript')
    await page.locator('.planner fieldset fieldset select').selectOption(id)
    await page.getByText(t('Save plan','সংরক্ষণ'),{exact:true}).click()
    await page.locator('.lanes article').waitFor()
    await noOverflow(page);await audit(page)
    await page.getByRole('button',{name:t('List','তালিকা'),exact:true}).click()
    await page.locator('.planner article button').click()
    await page.locator('.roadmap a[href="https://example.test/"]').waitFor()
    assert.equal(await page.locator('.planner textarea').last().inputValue(),'private text')
    await noOverflow(page);await audit(page)
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.planner textarea').last().isVisible(),false)
    assert.ok(await page.locator('.roadmap').isVisible())
    await page.emulateMedia({media:'screen'})
    await page.getByText(t('Delete plan','পরিকল্পনা মুছুন'),{exact:true}).click()
    await page.getByText(t('Plan deleted','পরিকল্পনা মুছেছে'),{exact:true}).waitFor()
    await page.close()
  }
  console.log('Planner denial, programme intake, vault, private print, board, list, deletion and axe passed')
}
