import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'

const base = 'http://127.0.0.1:3000'
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const browser = await chromium.launch({ channel: 'chrome' })

async function audit(page) {
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ path: axe })
  const violations = await page.evaluate(async () => (await window.axe.run()).violations
    .map(rule => [rule.id, rule.nodes.map(node => [node.target, node.failureSummary])]))
  assert.deepEqual(violations, [])
}

async function noOverflow(page) {
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('html,header,.study,dialog[open],.foot')]
    .filter(el => el.scrollWidth > el.clientWidth + 1)
    .map(el => [el.tagName, el.className, el.scrollWidth, el.clientWidth])), [])
}

async function ssr() {
  await Promise.all(['en', 'bn'].map(async language => {
    const bn = language === 'bn'
    const theme = bn ? 'dark' : 'light'
    const currency = bn ? 'EUR' : 'BDT'
    const response = await fetch(base, { headers: {
      cookie: 'lm-language=' + language + '; lm-theme=' + theme + '; lm-currency=' + currency,
    } })
    assert.equal(response.status, 200)
    const html = (await response.text()).replace(/<script[^>]*>[\s\S]*?<\/script>/g, '')
    assert.ok(html.includes('lang="' + language + '"'))
    assert.ok(html.includes('data-theme="' + theme + '"'))
    assert.ok(html.includes(currency) && !html.includes(bn ? 'BDT' : 'EUR'))
    assert.ok(html.includes(bn ? 'দক্ষতা শিখুন' : 'Learn a skill.'))
    assert.ok(!html.includes(bn ? 'Learn a skill.' : 'দক্ষতা শিখুন'))
  }))
  console.log('Concurrent request isolation passed')
}

async function view(width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  page.setDefaultTimeout(7000)
  const images = []
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => {
    if (response.request().resourceType() === 'image') {
      if (!response.ok()) errors.push(response.url())
      if (response.url().includes('LogicMaple-')) images.push(response.url())
    }
  })
  await page.goto(base, { waitUntil: 'networkidle' })
  assert.equal(await page.title(), 'LogicMaple | Intelligent and sustainable growth')
  await page.keyboard.press('Tab')
  assert.ok(await page.locator('a.skip:focus').count())
  await page.keyboard.press('Enter')
  await page.locator('#main:focus').waitFor()
  assert.equal(await page.getByRole('link', { name: 'LogicMaple home' }).count(), 1)
  const toggle = page.getByRole('button', { name: 'Dark mode' })
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await toggle.focus()
      await page.keyboard.press('Space')
    }
    await page.locator('html[data-theme="' + theme + '"]').waitFor()
    await page.evaluate(() => window.scrollTo(0, 0))
    assert.equal(await toggle.getAttribute('aria-pressed'), String(theme === 'dark'))
    await noOverflow(page)
    const logo = page.locator('footer img')
    if (width >= 560) {
      const variant = theme === 'dark' ? '2D' : '3D'
      await page.waitForFunction(v => {
        const image = document.querySelector('footer img')
        return image?.currentSrc.includes('LogicMaple-' + v) && image.complete && image.naturalWidth > 0
      }, variant)
      const box = await logo.boundingBox()
      assert.ok(box.width >= 440 && box.width === 3 * box.height)
      assert.equal(await logo.getAttribute('alt'), 'LogicMaple — Intelligent and sustainable growth')
      assert.equal(images.length, theme === 'light' ? 1 : 2)
    } else {
      assert.equal(images.length, 0)
      assert.ok(await page.locator('.signature').isVisible())
    }
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/' + width + '-' + theme + '.png' })
    console.log(width, theme, 'passed')
  }
  if (width === 360 || width === 768) {
    const menu = page.getByRole('button', { name: 'Menu' })
    await menu.focus()
    await page.keyboard.press('Enter')
    await page.locator('dialog[open]').waitFor()
    await noOverflow(page)
    await audit(page)
    assert.equal(await page.locator('dialog nav a').count(), 6)
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.ok(await menu.evaluate(el => el === document.activeElement))
  }
  await page.keyboard.press('/')
  await page.locator('dialog input:focus').waitFor()
  await page.keyboard.type('no-such-topic')
  await page.locator('dialog [role=status]').waitFor()
  await page.locator('dialog input').fill('academy')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.locator('#academy[open] summary:focus').waitFor()
  assert.equal(await page.locator('details').count(), 6)
  for (const details of await page.locator('details').all()) {
    if (await details.evaluate(node => node.open)) await details.locator('summary').click()
    await details.locator('summary').focus()
    await page.keyboard.press('Enter')
    assert.ok(await details.locator('p').isVisible())
    await page.keyboard.press('Space')
    assert.ok(await details.locator('p').isHidden())
  }
  if (width === 360) await page.getByRole('button', { name: 'Menu' }).click()
  await page.locator(width === 360 ? 'dialog .locale' : 'footer .locale').click()
  await page.locator('select[name=language]').selectOption('bn')
  await page.locator('select[name=currency]').selectOption('EUR')
  await audit(page)
  await page.locator('dialog form button').click()
  await page.locator('.toast').waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('html[lang=bn][data-theme=dark]').waitFor()
  assert.match(await page.locator('footer .locale').innerText(), /EUR/)
  await noOverflow(page)
  await audit(page)
  if (width === 1440) {
    for (const breakpoint of [320, 559, 560, 631, 851, 1021, 1101, 1241]) {
      await page.setViewportSize({ width: breakpoint, height: 900 })
      await noOverflow(page)
    }
  }
  assert.deepEqual(errors, [])
  await page.close()
}

async function searchAndErrors() {
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  let status = 401
  let items = []
  await page.route('**/api/v1/countries*', route => route.fulfill({ status,
    json: status === 200 ? { items, next: null } : { detail: 'private diagnostics' } }))
  await page.goto(base, { waitUntil: 'networkidle' })
  const input = page.locator('.study input')
  const submit = page.locator('.study button.action')
  await submit.click()
  await page.locator('#field-error').waitFor()
  await audit(page)
  for (const [code, message] of [[401,'session'],[403,'access'],[429,'Too many'],[503,'unavailable'],[200,'published yet']]) {
    status = code
    await input.fill('XA' + code)
    await submit.click()
    await page.locator('.results').getByText(message).first().waitFor()
    assert.doesNotMatch(await page.locator('body').innerText(), /private diagnostics/)
  }
  items = [{ code: 'XA', english: 'Synthetic', bangla: 'পরীক্ষা', state: 'Published', revision: 1, updatedUtc: '2026-01-01T00:00:00Z' }]
  await input.fill('XA')
  await submit.click()
  await page.getByText('Synthetic (XA)').waitFor()
  await input.fill('missing')
  await submit.click()
  await page.getByText('No matches.', { exact: false }).waitFor()
  // Fail only the browser's result sorter. Exercise the real Next boundary without a production fault route.
  await page.evaluate(() => {
    const original = Intl.Collator
    window.restoreSort = () => { Intl.Collator = original }
    Intl.Collator = function () { throw Error('test-only sort failure') }
  })
  await input.fill('Syn')
  await submit.click()
  await page.getByRole('button', { name: 'Try again' }).waitFor()
  await page.getByText('We couldn’t load this page').waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(), /test-only sort failure/)
  await page.evaluate(() => window.restoreSort())
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.locator('.hero').waitFor()
  const missing = await page.goto(base + '/unassigned-screen', { waitUntil: 'networkidle' })
  assert.equal(missing.status(), 404)
  await page.getByRole('heading', { name: 'Page not found' }).waitFor()
  await page.getByRole('navigation', { name: 'Breadcrumb' }).waitFor()
  await audit(page)
  await page.getByRole('link', { name: 'Back to home' }).click()
  await page.locator('.hero').waitFor()
  await page.close()
  console.log('Search, auth errors, route boundary, reset and 404 passed')
}

try {
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    if (width === 768) await page.context().addCookies([
      { url: base, name: 'lm-language', value: 'bn' }, { url: base, name: 'lm-theme', value: 'dark' }
    ])
    await page.route('**/api/v1/auth/**', route => route.fulfill({ json: route.request().url().endsWith('/inbox') ? [] : {
      email: 'test@example.test', id: 'test', roles: ['student'], sessions: [], displayName: '', mfa: false,
      analytics: false, ai: false, status: 'invalid', token: 'fixture'
    } }))
    for (const path of ['auth/register','auth/sign-in','me/settings']) {
      await page.goto(base + '/' + path)
      await page.locator('.account form').first().waitFor()
      await noOverflow(page)
      await audit(page)
      if (path === 'auth/sign-in') {
        await page.fill('[name=email]', 'test@example.test')
        await page.fill('[name=password]', 'Example-only42!')
        await page.locator('.account form button').click()
        await page.locator('.account [role=status]:not(:empty)').waitFor()
      }
    }
    await page.close()
  }
  console.log('Accounts layout and axe passed')
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({ viewport:{ width,height:900 } })
    if (width === 768) await page.context().addCookies([
      { url: base, name: 'lm-language', value: 'bn' }, { url: base, name: 'lm-theme', value: 'dark' }
    ])
    let owner = false
    await page.route('**/api/v1/auth/admin/workspace*', route => {
      const section = new URL(route.request().url()).searchParams.get('section')
      if (!owner && section === 'roles') return route.fulfill({status:403})
      return route.fulfill({ json: {
        sections:owner ? ['dashboard','roles','permissions','invitations','staff','sessions','users','flags','settings','history','audit'] : ['dashboard','permissions'],
        users:12, sessions:3, invitations:1, roles:['editor','owner'], notice:'', showNotice:false,
        rows:section==='roles' ? [{id:'1',label:'editor@example.test',detail:'editor'}] : [], more:false
      } })
    })
    await page.goto(base+'/admin')
    await page.locator('.metrics').waitFor()
    assert.equal(await page.locator('a[href*="/roles"],select[name=role]').count(),0)
    await page.locator('aside input').fill('permissions')
    assert.equal(await page.locator('aside nav a').count(),1)
    await audit(page)
    await page.goto(base+'/admin/access/roles')
    await page.locator('.desk').getByRole('alert').waitFor()
    assert.equal(await page.locator('select[name=role]').count(),0)
    owner = true
    await page.reload()
    await page.locator('select[name=role]').waitFor()
    await noOverflow(page)
    await audit(page)
    await page.close()
  }
  console.log('Admin editor denial, command filter, owner controls and axe passed')
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({ viewport:{ width,height:900 } })
    if (width === 768) await page.context().addCookies([
      { url:base, name:'lm-language', value:'bn' }, { url:base, name:'lm-theme', value:'dark' }
    ])
    let uploads = 0
    await page.route('**/api/v1/auth/csrf', route=>route.fulfill({json:{token:'fixture'}}))
    await page.route('**/api/v1/media**', async route=>{
      const request = route.request()
      if (request.method()==='POST') {
        assert.equal(request.headers()['x-csrf'],'fixture')
        uploads++
        await route.fulfill({status:202})
      } else if (request.url().includes('kind=client')) await route.fulfill({status:403})
      else await route.fulfill({json:{more:false, upload:true, items:[{
        id:'1', name:'Portfolio.pdf', kind:'document', type:'application/pdf', state:'quarantine',
        metadata:{folder:'Files',tags:'study',alt:'',credit:'',expires:null}, managed:true, referenced:true
      }]}})
    })
    await page.goto(base+'/me/files')
    await page.locator('.files article').waitFor()
    assert.equal(await page.locator('.files article button:disabled').count(),1)
    await page.locator('.fileHead button').click()
    await page.locator('input[type=file]').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 sample %%EOF')})
    const progress = page.locator('progress')
    await page.route('**/api/v1/media/upload', async route=>{
      await progress.waitFor()
      await route.fallback()
    })
    await page.locator('.fileEdit button').first().click()
    await page.locator('.fileEdit').waitFor({state:'detached'})
    assert.equal(uploads,1)
    await audit(page)
    await page.locator('.fileTabs button').nth(1).click()
    await page.fill('input[name=scope]','00000000-0000-0000-0000-000000000001')
    await page.locator('.fileSearch button').click()
    await page.locator('.files [role=alert]').waitFor()
    assert.equal(await page.locator('.fileHead button').count(),0)
    await page.goto(base+'/admin/media/assets')
    await page.locator('.fileHead button').click()
    await noOverflow(page)
    await audit(page)
    await page.close()
  }
  console.log('File upload progress, quarantine, referenced file, access denial and axe passed')
  await ssr()
  for (const width of [360, 768, 1440]) await view(width)
  await searchAndErrors()
} finally {
  await browser.close()
}
