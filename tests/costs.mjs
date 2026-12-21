import assert from 'node:assert/strict'

export async function costs(browser,base,audit,noOverflow){
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(9000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const source='https://example.test/'
    const guide={country:'DE',language:'en',cycle:2020,scope:'Graduate students',costs:'Tuition evidence',
      documents:'Document list',routes:'Routes',housing:'Housing information',work:'Work rules',postStudy:'After study',
      family:'Family notes',visa:source,source,checkedOn:'2020-01-01',reviewBy:'2020-04-01',
      exceptions:[{nationality:'BD',note:'Check exception',source}]}
    const entry={guide,revision:1,archived:false}
    const quote={base:'EUR',counter:'BDT',rate:125,observed:'2026-01-01T12:00:00Z',source,licence:'Fixture'}
    const totals={expenses:100,scholarship:0,net:100,refundable:0,cashNeeded:100,proof:500}
    let allowed=false
    page.on('dialog',d=>void d.accept())
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),path=new URL(req.url()).pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'fixture'})
      if(path.endsWith('/admin/access'))return allowed?json({publish:true,edit:true}):route.fulfill({status:403})
      if(req.method()==='POST'){
        assert.equal(req.headers()['x-csrf'],'fixture')
        const body=req.postDataJSON()
        if(path.endsWith('/budget')){
          assert.equal(body.lines.length,2)
          assert.equal(body.lines[1].kind,'proof')
          return json({firstYear:totals,degree:totals,currency:'EUR',quote,fxStatus:'stale'})
        }
        if(path.endsWith('/rates')){assert.equal(body.permitted,true);return json(1)}
        assert.equal(body.guide.country,'DE')
        return json(2)
      }
      if(path.endsWith('/guides'))return json([{entry,outdated:true}])
      return route.fulfill({status:401})
    })
    await page.goto(base+'/tools/costs')
    await page.locator('[name=months]').fill('12')
    await page.locator('[name=tuition]').fill('100')
    await page.locator('[name=proof]').fill('500')
    await page.locator('.costs button').click()
    await page.locator('.costs table').waitFor()
    await page.getByText(/72 hours|৭২ ঘণ্টা/).waitFor()
    await noOverflow(page);await audit(page)
    await page.goto(base+'/countries/DE/guide')
    await page.getByText('Check exception',{exact:false}).waitFor()
    await page.locator('.costs [role=alert]').waitFor()
    await page.locator('.costs input').fill('FR')
    await page.getByText(/No documented|ব্যতিক্রমের তথ্য/).waitFor()
    await noOverflow(page);await audit(page)
    await page.goto(base+'/admin/admissions/costs')
    await page.getByText(t('Publisher access required','প্রকাশের অনুমতি প্রয়োজন')).waitFor()
    allowed=true
    await page.reload()
    await page.locator('a[href="#edit"]').click()
    await page.getByText(t('Publish guide','নির্দেশিকা প্রকাশ'),{exact:true}).click()
    await page.getByText(t('Revision saved','সংস্করণ সংরক্ষিত')).waitFor()
    await page.locator('summary').first().click()
    await page.locator('textarea').fill(JSON.stringify([quote]))
    await page.locator('input[type=checkbox]').first().check()
    await page.getByText(t('Import rates','হার আমদানি'),{exact:true}).click()
    await page.getByText(/Rates imported|হার আমদানি হয়েছে/).waitFor()
    await noOverflow(page);await audit(page)
    await page.close()
  }
  console.log('Study costs, stale FX, guide warnings, editorial access, imports and axe passed')
}
