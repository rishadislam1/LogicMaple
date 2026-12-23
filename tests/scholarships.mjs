import assert from 'node:assert/strict'

export async function scholarships(browser,base,audit,noOverflow) {
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(12000)
    const bn=width===768
    const t=(en,local)=>bn?local:en
    if (bn) await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const id='a0000000-0000-4000-8000-000000000022'
    const award={id,revision:1,action:'publish',details:{
      title:'Science grant',cycle:2027,provider:{name:'Test foundation',website:'https://foundation.example.test/',profile:'Research grants'},
      funding:'partial',quota:15,benefits:[
        {kind:'tuition',coverage:'Half tuition',amount:null,currency:null,basis:'year'},
        {kind:'stipend',coverage:'Living allowance',amount:500,currency:'EUR',basis:'month'},
        {kind:'travel',coverage:'Single ticket',amount:null,currency:null,basis:'once'},
        {kind:'accommodation',coverage:'Shared room',amount:null,currency:null,basis:'term'},
      ],conditions:{citizenships:['BD'],minAge:18,maxAge:30,minimumGrade:null,gradeScale:null,workMonths:null,wording:'Eligible graduates',complete:true},
      call:{opens:null,deadline:'2027-05-01',certainty:'estimated',zone:'Europe/Paris',wording:'Projected date'},
      programmes:[id],applicationUrl:'https://foundation.example.test/apply',
      source:{officialSource:'https://foundation.example.test/terms',checkedOn:'2026-01-01'}}}
    let allowed=false
    let published=false
    page.on('dialog',dialog=>void dialog.accept())
    await page.route('**/api/v1/**',route=>{
      const req=route.request()
      const path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if (path.endsWith('/auth/csrf')) return json({token:'fixture'})
      if (path.includes('/programmes/')) return json({programme:{title:'Linked programme'}})
      if (path.endsWith('/saved')) return route.fulfill({status:401})
      if (path.includes('/admin/') && !allowed) return route.fulfill({status:403})
      if (req.method()==='POST') {
        assert.equal(req.headers()['x-csrf'],'fixture')
        const body=req.postDataJSON()
        if (path.endsWith('/match')) {
          assert.equal(body.answers.citizenship,'BD')
          assert.equal(body.answers.age,null)
          return json({items:[{award,decision:{status:'review',failed:[],review:['age','deadline']}}],total:1})
        }
        assert.equal(body.action,'publish')
        assert.equal(body.details.title,'Updated grant')
        assert.equal(body.details.benefits.length,4)
        published=true
        return json({...award,revision:2,details:body.details})
      }
      if (path.endsWith('/scholarships')) return json({items:[award],page:0,total:1})
      if (path.endsWith('/'+id)) return json(award)
      return route.fulfill({status:401})
    })
    await page.goto(base+'/scholarships')
    await page.getByText('Half tuition',{exact:false}).waitFor()
    await page.locator('.awards summary').click()
    await page.locator('input[name=citizenship]').fill('bd')
    await page.getByRole('button',{name:t('Check eligibility','যোগ্যতা যাচাই'),exact:true}).click()
    await page.locator('[data-status=review]').waitFor()
    assert.match(await page.locator('.award-outcome').innerText(),bn?/বয়স/:/Age/)
    assert.doesNotMatch(page.url(),/BD|age=/)
    await audit(page)
    await noOverflow(page)
    await page.getByRole('link',{name:'Test foundation'}).click()
    await page.getByText('Research grants').waitFor()
    await page.getByRole('link',{name:'Science grant'}).click()
    await page.getByRole('link',{name:'Linked programme'}).waitFor()
    await page.locator('[data-certainty=estimated]').waitFor()
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    assert.equal(await page.locator('.award-apply').getAttribute('href'),award.details.applicationUrl)
    const details=await page.locator('.award-summary').innerText()
    for (const value of ['Half tuition','EUR 500','Single ticket','Shared room',t('Partial funding','আংশিক অর্থায়ন')]) assert.ok(details.includes(value))
    assert.doesNotMatch(details,/Full funding|পূর্ণ অর্থায়ন/)
    await page.getByRole('button',{name:t('Save on this device','ডিভাইসে রাখুন')}).click()
    await audit(page)
    await noOverflow(page)
    if(process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/scholarship-'+width+'.png',fullPage:true})
    await page.goto(base+'/me/saved')
    await page.getByRole('link',{name:'Science grant'}).waitFor()
    await page.goto(base+'/admin/admissions/scholarships')
    await page.locator('.awards [role=alert]').waitFor()
    allowed=true
    await page.reload()
    await page.getByRole('button',{name:/Science grant/}).click()
    await page.getByRole('textbox',{name:t('Award title','বৃত্তির নাম'),exact:true}).fill('Updated grant')
    await page.locator('button[value=publish]').click()
    await page.locator('.awards [role=status]').filter({hasText:t('Award revision saved.','বৃত্তির সংস্করণ সংরক্ষিত।')}).waitFor()
    assert.ok(published)
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
    await audit(page)
    await noOverflow(page)
    if(process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/award-editor-'+width+'.png',fullPage:true})
    await page.close()
  }
  console.log('Scholarship coverage, matching, provider, application, bookmarks, staff permissions, publication and axe passed')
}
