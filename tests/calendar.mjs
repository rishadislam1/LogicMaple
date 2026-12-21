import assert from 'node:assert/strict'

export async function calendar(browser,base,audit,noOverflow){
  for(const width of [360,768,1440]){
    const page=await browser.newPage({viewport:{width,height:900}})
    page.setDefaultTimeout(8000)
    const bn=width===768
    const t=(en,b)=>bn?b:en
    if(bn)await page.context().addCookies([{url:base,name:'lm-language',value:'bn'},{url:base,name:'lm-theme',value:'dark'}])
    const details={title:'Research fellowship',country:'DE',round:'First call',cycle:2028,status:'estimated',opens:null,
      closes:'2028-02-29',hour:null,offsetMinutes:null,zone:'Europe/Berlin',wording:'Provisional date',source:'https://example.test/',
      checkedOn:'2026-01-01',action:'Prepare transcripts',excerpt:null,licence:null}
    const item={details,id:'a0000000-0000-4000-8000-000000000023',sequence:1,tracked:false,changed:false,instant:null}
    let allowed=false,subscribed=false
    page.on('dialog',d=>void d.accept())
    await page.route('**/api/v1/**',route=>{
      const req=route.request(),url=new URL(req.url()),path=url.pathname
      const json=value=>route.fulfill({json:value})
      if(path.endsWith('/auth/csrf'))return json({token:'fixture'})
      if(path.endsWith('/admin/access'))return allowed?json({publish:true,edit:true}):route.fulfill({status:403})
      if(req.method()==='POST'){
        assert.equal(req.headers()['x-csrf'],'fixture')
        if(path.endsWith('/track')){item.tracked=true;return route.fulfill({status:204})}
        if(path.endsWith('/subscription')){
          subscribed=url.searchParams.get('revoke')==='false'
          return json({token:subscribed?'fixture':null})
        }
        assert.equal(req.postDataJSON().details.title,'Research fellowship')
        return json(item.id)
      }
      if(path.endsWith('/deadlines'))return json({signedIn:true,subscribed,items:[item]})
      return route.fulfill({status:401})
    })
    await page.goto(base+'/deadlines?country=DE&month=2028-02')
    await page.getByText('Research fellowship').waitFor()
    await page.locator('.month-grid a').click()
    await page.getByText(t('Track','অনুসরণ'),{exact:true}).click()
    await page.getByText(t('Untrack','অনুসরণ বন্ধ'),{exact:true}).waitFor()
    await page.locator('.calendar summary').click()
    await page.getByText(t('Create link','লিংক তৈরি')).click()
    await page.locator('.calendar input[readonly]').waitFor()
    await page.getByText(t('Revoke','বাতিল করুন'),{exact:true}).click()
    await page.getByText(t('Create link','লিংক তৈরি')).waitFor()
    await audit(page);await noOverflow(page)
    if(width===360){
      const pdf=await page.pdf({tagged:true,format:'A4'})
      assert.ok(pdf.includes('/StructTreeRoot'))
      assert.ok(!pdf.includes('private.ics'))
    }
    await page.goto(base+'/admin/admissions/deadlines')
    await page.getByText(t('Publisher access required','প্রকাশের অনুমতি প্রয়োজন')).waitFor()
    allowed=true
    await page.reload()
    await page.locator('a[href="#editor"]').click()
    await page.getByText(t('Review and publish','পর্যালোচনা ও প্রকাশ')).click()
    await page.getByText(t('Published','প্রকাশিত'),{exact:true}).waitFor()
    await audit(page);await noOverflow(page)
    await page.close()
  }
  console.log('Calendar, tracking, private link, tagged print, denial, editor and axe passed')
}
