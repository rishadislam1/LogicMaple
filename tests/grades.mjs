import assert from 'node:assert/strict'

export async function grades(browser, base, audit, noOverflow) {
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({ viewport:{ width, height:900 } })
    page.setDefaultTimeout(15000)
    const bn = width === 768
    if (bn) await page.context().addCookies([{ url:base, name:'lm-language', value:'bn' }, { url:base, name:'lm-theme', value:'dark' }])
    const id = 'e0000000-0000-4000-8000-000000000020'
    const scale = { name:'Example University', target:'Points', source:'https://example.test/scale', cycle:'2026',
      checkedOn:'2026-01-01', worst:5, best:1, pass:4, targetBest:4, targetPass:1, bands:[], semesterToEcts:null }
    const item = { id, revision:1, scale, archived:false }
    let saved = null
    let staff = false
    page.on('dialog', dialog => void dialog.accept())
    await page.route('**/api/v1/auth/csrf', r => r.fulfill({ json:{ token:'fixture' } }))
    await page.route('**/api/v1/admissions/**', r => {
      const req = r.request()
      const path = new URL(req.url()).pathname
      if (req.method() !== 'GET') assert.equal(req.headers()['x-csrf'], 'fixture')
      if (path.endsWith('/templates')) return r.fulfill({json:[item]})
      if (path.endsWith('/equivalences')) {
        if (!staff) return r.fulfill({status:403})
        if (req.method() === 'GET') return r.fulfill({json:[item]})
        assert.equal(req.postDataJSON().scale.target,'New points')
        return r.fulfill({json:{ ...item, revision:2, scale:req.postDataJSON().scale }})
      }
      if (path.endsWith('/calculate')) {
        const d = req.postDataJSON()
        assert.equal(d.template,id)
        assert.equal(Number(d.modules[0].grade),2)
        assert.equal(d.complete,true)
        assert.equal(d.modules[0].prerequisite,'Math')
        return r.fulfill({json:{ average:2,converted:3,mappedEcts:null,shortfall:null,
          gradeStatus:'converted',creditStatus:'unsupported',evidence:item,informal:true }})
      }
      if (path.endsWith('/transcript')) {
        if (req.method() === 'PUT') saved = req.postDataJSON().draft
        if (req.method() === 'DELETE') { saved = null; return r.fulfill({status:204}) }
        return r.fulfill({json:{draft:saved,version:saved ? id : null}})
      }
      return r.fulfill({status:404})
    })
    await page.goto(base+'/tools/grades')
    const button = name => page.getByRole('button',{name,exact:true})
    await page.getByRole('button',{name:/Example University/}).click()
    await page.locator('.grades summary').click()
    if (width === 360) {
      const bytes = await page.evaluate(() => {
        const canvas = document.createElement('canvas')
        canvas.width=600
        canvas.height=100
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='white'
        ctx.fillRect(0,0,600,100)
        ctx.fillStyle='black'
        ctx.font='44px Arial'
        ctx.fillText('Calculus',30,65)
        return canvas.toDataURL().split(',')[1]
      })
      await page.locator('.grades input[type=file]').last().setInputFiles({name:'page.png',mimeType:'image/png',buffer:Buffer.from(bytes,'base64')})
      await page.waitForFunction(() => /calculus/i.test(document.querySelector('.grades textarea').value), null, {timeout:30000})
    }
    await page.locator('.grades input[type=file]').first().setInputFiles({name:'sheet.csv',mimeType:'text/csv',buffer:Buffer.from('M1,Calculus,3,4,Math')})
    await page.waitForFunction(() => document.querySelector('.grades textarea').value.startsWith('M1'))
    await button(bn?'সারি আমদানি':'Import rows').click()
    await page.getByLabel(bn?'নম্বর':'Grade',{exact:true}).fill('2')
    await page.locator('.grades input[type=checkbox]').check()
    await button(bn?'হিসাব করুন':'Calculate').click()
    await page.locator('.grade-note h2').waitFor()
    await audit(page)
    await noOverflow(page)
    await page.evaluate(() => window.scrollTo({ top:0, behavior:'instant' }))
    if (process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/grades-'+width+'.png',fullPage:true})
    await button(bn?'ব্যক্তিগত ট্রান্সক্রিপ্ট সংরক্ষণ':'Save private transcript').click()
    await button(bn?'সংরক্ষিত ট্রান্সক্রিপ্ট মুছুন':'Delete saved transcript').waitFor()
    assert.equal(saved.modules[0].grade,'2')
    await page.reload()
    await button(bn?'ব্যক্তিগত ট্রান্সক্রিপ্ট লোড':'Load private transcript').click()
    await button(bn?'সংরক্ষিত ট্রান্সক্রিপ্ট মুছুন':'Delete saved transcript').click()
    await page.getByText(bn?'ট্রান্সক্রিপ্ট মুছে ফেলা হয়েছে।':'Transcript deleted.').waitFor()
    assert.equal(saved,null)
    await page.goto(base+'/admin/admissions/equivalences')
    await page.locator('.grades [role=alert]').waitFor()
    staff = true
    await page.reload()
    await page.getByRole('button',{name:/Example University/}).click()
    await page.locator('input[name=target]').fill('New points')
    await button(bn?'প্রকাশ করুন':'Publish').click()
    await page.getByText(bn?'সংস্করণ সংরক্ষিত।':'Revision saved.').waitFor()
    await audit(page)
    await noOverflow(page)
    await page.close()
  }
  console.log('Grade library, local OCR, transcript correction, private deletion, denial, publish and axe passed')
}
