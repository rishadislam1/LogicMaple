import assert from 'node:assert/strict'

export async function shortlists(browser,base,audit,noOverflow) {
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(12000)
    const bn = width === 768
    if (bn) await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        return type === 'webgl2' ? null : original.call(this,type,...args)
      }
    })
    const t = (a,b) => bn ? b : a
    if (bn) await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const ids = [1,2,3].map(i => 'a0000000-0000-4000-8000-00000000000'+i)
    const source = {officialSource:'https://example.test/fees',checkedOn:'2026-01-01'}
    const evidence = {url:source.officialSource,checkedOn:source.checkedOn,note:'Example'}
    const institution = {id:ids[2],name:'Test University',destination:'FR'}
    const country = {code:'FR',name:'France',territoryCode:'FR',facts:{names:[{language:'en',name:'France'}],
      territory:'France',region:'Europe',recognitionAuthority:'Authority',studentWorkRules:'Permit required in fixture',
      membership:[],cities:[],applicantCategories:[],evidence}}
    let state = {list:{choices:[],folders:[],searches:[]},version:null}
    let shared = null
    let merges = 0
    const button = name => page.getByRole('button',{name,exact:true})
    page.on('dialog',d => void d.accept())
    await page.route('**/api/v1/**', r => {
      const req = r.request()
      const path = new URL(req.url()).pathname
      const json = value => r.fulfill({json:value})
      if (path.endsWith('/auth/csrf')) return json({token:'fixture'})
      if (path.endsWith('/destinations/FR')) return json(country)
      if (path.includes('/institutions/')) return json({id:ids[2],destinationCode:'FR',facts:{names:[{language:'en',name:institution.name}],
        ownership:'Public',evidence,officialDomains:[],externalIds:[],campuses:[],accreditation:[]}})
      if (path.endsWith('/evidence')) return json([{category:'scholarships',field:'title',value:'Test award',
        url:evidence.url,checkedOn:evidence.checkedOn,fieldId:ids[0],freshness:'current',attribution:'Test'}])
      if (path.includes('/programmes/')) {
        const id = path.split('/').pop()
        const first = id===ids[0]
        const title = first?'Annual course':'Semester course'
        return json({programme:{id,title,year:2026,revision:1,institution,department:{name:'Science'}},dates:[],
          draft:{academicYearStart:2026,language:'English',durationMonths:24,level:1,modality:1,requiredCredits:{amount:120,system:'ECTS'},
            field:{code:'01',name:'Science'},source,specializations:[],categories:[],exceptions:[],
            rules:[{category:'all',wording:'Degree required',source}],
            fees:[{name:'Tuition',amount:first?2000:1000,basis:first?'Year':'Semester',currency:'EUR',category:'all',source}],
            intakes:[{name:'Autumn',rounds:[{id:ids[0],name:'Portal',category:'all',portal:evidence.url,deadline:{wording:'Rolling'}}]}]}})
      }
      if (!path.startsWith('/api/v1/admissions/')) return r.fulfill({status:401})
      if (req.method()!=='GET') assert.equal(req.headers()['x-csrf'],'fixture')
      if (path.endsWith('/saved')) {
        if (req.method()==='PUT') state={...req.postDataJSON(),version:ids[0]}
        return json(state)
      }
      if (path.endsWith('/merge')) {
        merges++
        const targets=req.postDataJSON().targets
        assert.equal(targets.length,4)
        state.list.choices=targets.map(target => ({target,note:null}))
        return json(state)
      }
      if (path.endsWith('/links')) {
        if (req.method()==='GET') return json([])
        const body=req.postDataJSON()
        assert.deepEqual(Object.keys(body).sort(),['days','targets'])
        shared={targets:body.targets,expires:new Date(Date.now()+600000).toISOString()}
        return json({...shared,token:ids[0]})
      }
      if (path.endsWith('/read')) return shared ? json(shared) : r.fulfill({status:404})
      if (req.method()==='DELETE') {shared=null;return r.fulfill({status:204})}
      return r.fulfill({status:404})
    })
    for (const path of ['/countries/FR','/universities/'+ids[2],'/programmes/'+ids[0],'/programmes/'+ids[1]]) {
      await page.goto(base+path)
      await button(t('Save on this device','ডিভাইসে রাখুন')).click()
      await button(t('Remove from device','ডিভাইস থেকে সরান')).waitFor()
    }
    await page.goto(base+'/search?q=art')
    await page.locator('.save-query summary').click()
    await page.locator('.save-query input').fill('Art search')
    await button(t('Save to account','অ্যাকাউন্টে রাখুন')).click()
    await page.getByText(t('Search saved.','সংরক্ষিত।')).waitFor()
    await page.goto(base+'/me/saved')
    await page.locator('.saved-items li').nth(3).waitFor()
    assert.equal(merges,0)
    await button(t('Merge device favourites into account','ডিভাইসের পছন্দ অ্যাকাউন্টে একত্রিত করুন')).click()
    await page.getByRole('link',{name:'Art search'}).waitFor()
    assert.equal(merges,1)
    const first = page.locator('.saved-items li').first()
    await first.locator('textarea').fill('Secret plans')
    await first.locator('form button').click()
    await page.getByText(t('Saved to account.','অ্যাকাউন্টে সংরক্ষিত।')).waitFor()
    for (const item of await page.locator('.saved-items input').all()) await item.check()
    await page.locator('input[name=collection]').fill('Ideas')
    await button(t('Create from selection','নির্বাচন থেকে তৈরি করুন')).click()
    await page.locator('option[value="Ideas"], option').filter({hasText:'Ideas'}).first().waitFor({state:'attached'})
    assert.equal(await page.locator('.comparison select').inputValue(),'0')
    await page.locator('.comparison select').selectOption('2')
    const fees = page.locator('tbody tr').filter({hasText:'Tuition'})
    assert.match(await fees.innerText(),/Year/)
    assert.match(await fees.innerText(),/Semester/)
    assert.equal((await fees.innerText()).split(t('Annual estimate · EUR 2,000','বার্ষিক অনুমান · EUR ২,০০০')).length,3)
    assert.match(await fees.innerText(),bn?/অজানা/:/Unknown/)
    assert.match(await page.locator('.comparison').innerText(),/Permit required in fixture/)
    await button(t('Show 3D globe','থ্রিডি গ্লোব দেখুন')).click()
    await page.waitForFunction(() => document.querySelector('.geo canvas')?.width===640 || /Globe unavailable|উপরের তালিকা/.test(document.body.innerText))
    if (bn) await page.getByText('উপরের তালিকা ব্যবহার করুন।').waitFor()
    assert.equal(await page.locator('.comparison li').count(),4)
    await noOverflow(page)
    await audit(page)
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}))
    if (process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/shortlist-'+width+'.png',fullPage:true})
    await button(t('Create read-only link','শুধু দেখার লিংক তৈরি')).click()
    const url=await page.locator('a[href^="/compare#"]').getAttribute('href')
    await page.goto(base+url)
    await page.locator('.comparison table').waitFor()
    assert.doesNotMatch(await page.locator('body').innerText(),/Secret plans|Ideas|Art search/)
    assert.equal(await page.locator('textarea').count(),0)
    await audit(page)
    await page.goto(base+'/me/saved')
    await page.getByRole('button',{name:/My account|আমার অ্যাকাউন্ট/}).click()
    assert.equal(await first.locator('textarea').inputValue(),'Secret plans')
    await page.locator('.saved-items input').first().check()
    await page.locator('.saved-items input').last().check()
    await button(t('Create read-only link','শুধু দেখার লিংক তৈরি')).click()
    await button(t('Revoke','বাতিল')).click()
    await page.getByText(t('Link revoked.','লিংক বাতিল হয়েছে।')).waitFor()
    await page.goto(base+url)
    await page.locator('.shortlist [role=alert]').waitFor()
    await page.close()
  }
  console.log('Shortlists, explicit merge, saved search, fee periods, missing data, sharing, revocation and axe passed')
}
