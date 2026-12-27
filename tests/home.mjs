import { articles } from './articles.mjs'
import { planner } from './planner.mjs'
import { costs } from './costs.mjs'
import { calendar } from './calendar.mjs'
import { scholarships } from './scholarships.mjs'
import { shortlists } from './shortlists.mjs'
import { grades } from './grades.mjs'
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
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('html,header,.programme-discovery,.catalogue-search,dialog[open],.foot')]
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
  await page.route('**/api/v1/search/home*', route => route.fulfill({ json: {
    closingSoon: [{ kind:'programmes', id:'fixture', title:'Programme fixture', url:'/programmes/fixture', country:'FR', closes:'2099-01-15T17:00:00Z' }],
    scholarships: [{ kind:'scholarships', id:'award', title:'Scholarship fixture', url:'https://example.test/award' }],
    countryGuides: [{ kind:'countries', id:'FR', title:'France', url:'/countries/FR' }],
  } }))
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
    const logo = page.locator('.hero-artwork img')
    if (width >= 1100) {
      const variant = theme === 'dark' ? '2D' : '3D'
      await page.waitForFunction(v => {
        const image = document.querySelector('.hero-artwork img')
        return image?.currentSrc.includes('LogicMaple-' + v) && image.complete && image.naturalWidth > 0
      }, variant)
      const box = await logo.boundingBox()
      assert.ok(box.width >= 440 && Math.abs(box.width - 3 * box.height) < 0.1)
      assert.equal(await logo.getAttribute('alt'), '')
      assert.equal(images.length, theme === 'light' ? 1 : 2)
    } else {
      assert.ok(await logo.isHidden())
      assert.ok(await page.locator('.header-brand .wordmark').isVisible())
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
    assert.deepEqual(await page.locator('dialog nav a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
      ['/search','/countries','/scholarships','/deadlines','/tools/eligibility','/auth/sign-in','/help'])
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.ok(await menu.evaluate(el => el === document.activeElement))
  }
  await page.keyboard.press('/')
  await page.locator('dialog input:focus').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'detached' })
  await page.getByRole('heading', { name:'Featured free learning' }).waitFor()
  await page.getByRole('link', { name:'Programme fixture' }).waitFor()
  await page.getByRole('link', { name:'Scholarship fixture' }).waitFor()
  assert.equal(await page.getByRole('link', { name:/Browse tools|Request a project/ }).count(), 0)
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
  const page = await browser.newPage({ viewport:{ width:360, height:900 } })
  page.setDefaultTimeout(8000)
  let status = 503
  let items = []
  let searched = ''
  let releaseFault
  const sample = { kind:'programmes', id:'fixture', title:'Published engineering', url:'/programmes/fixture', country:'FR',
    degree:1, language:'French', field:'061', checkedOn:'2026-01-01', closes:'2099-07-15T15:00:00Z', moiConfirmed:true }
  await page.route('**/api/v1/search?*', async route => {
    const query = new URL(route.request().url()).searchParams
    searched = query.toString()
    if (query.get('q') === 'test-boundary' && !releaseFault) await new Promise(resolve => { releaseFault = resolve })
    const entries = query.get('q') === 'missing' ? [] : query.get('after') ? [{ ...sample, id:'page-2', title:'Second page fixture' }] : items
    return route.fulfill({ status, json: status === 200 ? {
      groups: entries.length ? [{ kind:'programmes', items:entries, next:query.get('after') ? null : 'fixture-cursor' }] : [],
      facets: [{ kind:'country', value:'FR', label:'France', count:3 }],
    } : { detail:'private diagnostics' } })
  })
  await page.route('**/api/v1/search/suggest?*', route => route.fulfill({ json:[sample] }))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('combobox', { name:'Find a programme' }).fill('engi')
  const option = page.getByRole('option', { name:/Published engineering/ })
  await option.waitFor()
  await page.getByRole('combobox', { name:'Find a programme' }).press('ArrowDown')
  assert.equal(await option.getAttribute('aria-selected'), 'true')
  await page.getByRole('combobox', { name:'Find a programme' }).press('Escape')
  await page.getByRole('button', { name:'Search',exact:true }).click()
  await page.waitForURL('**/search*')
  for (const [code, message] of [[400,'Check the filter values'],[429,'Too many searches'],[503,'Search is unavailable'],[200,'No results match']]) {
    status = code
    await page.goto(base + '/search?kind=programmes&q=engineering')
    await page.locator('.search-results').getByText(message, { exact:false }).waitFor()
    assert.doesNotMatch(await page.locator('body').innerText(), /private diagnostics/)
  }
  items = [sample]
  await page.goto(base + '/search?kind=programmes&q=engineering')
  await page.getByRole('link', { name:'Published engineering' }).waitFor()
  await page.getByRole('button', { name:'Filters and sort' }).click()
  const filters = page.getByRole('dialog', { name:'Filters and sort' })
  await filters.getByLabel('Country code').fill('FR')
  await filters.getByLabel('Applicant category code').fill('international')
  await filters.getByLabel('Open now').check()
  await filters.getByLabel('Confirmed MOI acceptance').check()
  await audit(page)
  await filters.getByRole('button', { name:'Apply filters' }).click()
  await page.waitForURL(url => url.searchParams.get('moi') === 'true')
  await until(() => searched.includes('openNow=true') && searched.includes('country=FR'), 'search URL filters')
  const shared = page.url()
  await page.getByRole('link', { name:'Next page' }).click()
  await page.getByRole('link', { name:'Second page fixture' }).waitFor()
  await page.goBack()
  assert.equal(page.url(), shared)
  await page.reload()
  await page.getByRole('link', { name:'Published engineering' }).waitFor()
  await page.getByText('MOI confirmed for this applicant category').waitFor()
  assert.equal(await page.locator('.wordmark:visible').count(), 1)
  await noOverflow(page)
  await audit(page)
  if (process.env.LM_SCREENSHOTS) await page.screenshot({ path:process.env.LM_SCREENSHOTS + '/search-360.png', fullPage:true })
  await page.setViewportSize({width:1440,height:900})
  await page.getByLabel('Country code').evaluate(input => { if (input.value !== 'FR') throw Error('Lost shared country filter') })
  await audit(page)
  await page.goto(base + '/search?kind=programmes&q=test-boundary')
  await until(() => releaseFault, 'delayed result for route boundary')
  await page.evaluate(() => {
    const original = Intl.DateTimeFormat
    window.restoreSearchDate = () => { Intl.DateTimeFormat = original }
    Intl.DateTimeFormat = function () { throw Error('test-only date failure') }
  })
  releaseFault()
  await page.getByText('We couldn’t load this page').waitFor()
  assert.doesNotMatch(await page.locator('body').innerText(), /test-only date failure/)
  await page.evaluate(() => window.restoreSearchDate())
  await page.getByRole('button', { name:'Try again' }).click()
  await page.getByRole('link', { name:'Published engineering' }).waitFor()
  const missing = await page.goto(base + '/unassigned-screen', { waitUntil: 'networkidle' })
  assert.equal(missing.status(), 404)
  await page.getByRole('heading', { name: 'Page not found' }).waitFor()
  await page.getByRole('navigation', { name: 'Breadcrumb' }).waitFor()
  await audit(page)
  await page.getByRole('link', { name: 'Back to home' }).click()
  await page.locator('.hero').waitFor()
  await page.close()
  console.log('Search suggestions, URL filters, pagination, mobile sheet, failures and 404 passed')
}

async function until(check, what, ms = 8000) {
  const end = Date.now() + ms
  while (!await check()) {
    if (Date.now() > end) throw Error('Timed out waiting for ' + what)
    await new Promise(resolve => setTimeout(resolve, 50))
  }
}

async function eligibility() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport:{ width, height:900 } })
    page.setDefaultTimeout(8000)
    const bn = width === 768
    if (bn) await page.context().addCookies([{ url:base, name:'lm-language', value:'bn' }, { url:base, name:'lm-theme', value:'dark' }])
    let saved = null
    let profile = null
    let permitted = false
    const id = 'b0000000-0000-4000-8000-000000000019'
    const source = { officialSource:'https://eligibility.example.test/bd', checkedOn:'2026-01-01' }
    await page.route('**/api/v1/auth/csrf', route => route.fulfill({ json:{ token:'fixture' } }))
    await page.route('**/api/v1/admissions/eligibility/draft', route => {
      if (route.request().method() === 'PUT') {
        assert.equal(route.request().headers()['x-csrf'], 'fixture')
        saved = route.request().postDataJSON()
        assert.equal(saved.applicant.citizenship, 'IN')
        assert.equal(saved.applicant.residence, 'DE')
        assert.equal(saved.applicant.qualificationCountry, 'BD')
        assert.equal(saved.applicant.grade, 3.2)
        assert.equal(saved.applicant.age, undefined)
      }
      return route.fulfill({ json:{ draft:saved, expired:false } })
    })
    await page.route('**/api/v1/admissions/eligibility/profile*', route => {
      const request = route.request()
      if (!permitted) return route.fulfill({ status:401 })
      if (request.method() === 'PUT') {
        assert.equal(request.headers()['x-csrf'], 'fixture')
        profile = request.postDataJSON().draft
      }
      if (request.method() === 'DELETE') {
        profile = null
        return route.fulfill({ status:204 })
      }
      return route.fulfill({ json:{ draft:profile, version:profile ? id : null } })
    })
    await page.route('**/api/v1/admissions/eligibility/assess', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      const data = route.request().postDataJSON()
      assert.equal(data.applicant.grade, 3.2)
      assert.equal(data.applicant.qualificationCountry, 'BD')
      assert.equal(data.age, null)
      return route.fulfill({ json:{ items:[{ programme:id, title:'Evidence science', academicYear:2026, revision:2,
        engineVersion:1, status:'matched', preferredMatched:0, ageRelevant:false, explanations:[
          { metric:'grade', importance:'hard', status:'matched', reason:'requirement-met', requirement:'Bangladesh grade threshold', sources:[source] },
          { metric:'work-months', importance:'preferred', status:'needs-review', reason:'missing-evidence', requirement:'Optional work evidence', sources:[source] },
        ] }], next:null } })
    })
    await page.goto(base + '/tools/eligibility')
    await page.locator('input[name=citizenship]').fill('IN')
    await page.locator('input[name=residence]').fill('DE')
    await page.locator('input[name=qualificationCountry]').fill('BD')
    await page.getByRole('button', { name:bn ? 'এগিয়ে যান' : 'Continue' }).click()
    await page.locator('input[name=grade]').fill('3.2')
    await page.locator('input[name=gradeScale]').fill('CGPA 4.0')
    await page.getByRole('button', { name:bn ? 'এই ব্রাউজারে সংরক্ষণ' : 'Save on this browser' }).click()
    await page.getByText(bn ? 'এই ব্রাউজারে খসড়া সাত দিনের জন্য সংরক্ষিত হয়েছে।' : 'Draft saved on this browser for seven days.').waitFor()
    await page.reload()
    await page.locator('input[name=grade]').waitFor()
    assert.equal(await page.locator('input[name=grade]').inputValue(), '3.2')
    await page.getByRole('button', { name:bn ? 'এগিয়ে যান' : 'Continue' }).click()
    assert.equal(await page.locator('input[name=age]').count(), 0)
    await page.getByRole('button', { name:bn ? 'মূল্যায়ন চালান' : 'Run assessment' }).click()
    await page.getByRole('link', { name:'Evidence science' }).waitFor()
    await page.getByText('Bangladesh grade threshold').waitFor()
    await audit(page)
    await noOverflow(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path:`${process.env.LM_SCREENSHOTS}/eligibility-${width}.png`, fullPage:true })

    await page.goto(base + '/me/profile')
    await page.locator('.eligibility').getByRole('alert').waitFor()
    permitted = true
    await page.reload()
    await page.getByRole('button', { name:bn ? 'ব্রাউজারের খসড়া লোড করুন' : 'Load browser draft' }).click()
    await page.getByText(bn ? 'খসড়া ফরমে লোড হয়েছে। পরিবর্তন রাখতে সংরক্ষণ করুন।' : 'Draft loaded into the form. Save explicitly to keep your changes.').waitFor()
    assert.equal(await page.locator('input[name=grade]').inputValue(), '3.2')
    await page.getByRole('button', { name:bn ? 'ব্যক্তিগত প্রোফাইল সংরক্ষণ' : 'Save private profile' }).click()
    await page.getByText(bn ? 'ব্যক্তিগত প্রোফাইল সংরক্ষিত হয়েছে।' : 'Private profile saved.').waitFor()
    await audit(page)
    page.on('dialog', dialog => void dialog.accept())
    await page.getByRole('button', { name:bn ? 'সংরক্ষিত প্রোফাইল মুছুন' : 'Clear saved profile' }).click()
    await page.getByText(bn ? 'সংরক্ষিত মূল্যায়ন মুছে ফেলা হয়েছে।' : 'Saved assessment cleared.').waitFor()
    await page.close()
  }
  console.log('Eligibility guest resume, assessment sources, profile permissions, save, delete and axe passed')
}

// Emulates the SignalR JSON protocol over WebSockets so the real browser middleware is exercised.
async function mockHub(page, name, allow = () => true) {
  const hub = { sockets: [], negotiations: 0, closed: 0 }
  await page.route(`**/hubs/${name}/negotiate*`, route => {
    hub.negotiations++
    if (!allow()) return route.fulfill({ status: 403 })
    return route.fulfill({ json: { negotiateVersion: 1, connectionId: 'c' + hub.negotiations, connectionToken: 't' + hub.negotiations,
      availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text', 'Binary'] }] } })
  })
  await page.routeWebSocket(new RegExp(`/hubs/${name}\\?`), ws => {
    hub.sockets.push(ws)
    ws.onMessage(message => { if (String(message).includes('"protocol"')) ws.send('{}\u001e') })
    ws.onClose(() => { hub.closed++ })
  })
  hub.send = (target, ...args) => hub.sockets.at(-1).send(JSON.stringify({ type: 1, target, arguments: args }) + '\u001e')
  hub.drop = () => hub.sockets.at(-1).close({ code: 1011, reason: 'test drop' })
  return hub
}

async function liveUpdates() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const cookies = [{ url: base, name: 'lm-signed-in', value: '1' }]
    if (width === 768) cookies.push({ url: base, name: 'lm-language', value: 'bn' }, { url: base, name: 'lm-theme', value: 'dark' })
    await page.context().addCookies(cookies)
    let fetches = 0, status = 200, marked = []
    const item = (seq, read, kind = 'role-invited') => ({ id: '00000000-0000-0000-0000-00000000000' + seq, seq, kind,
      detail: 'author', created: '2026-12-19T10:00:00Z', read })
    let items = [item(1, false)]
    await page.route('**/api/v1/notifications*', route => {
      fetches++
      if (status !== 200) return route.fulfill({ status, json: { detail: 'private diagnostics' } })
      return route.fulfill({ json: { items, latest: Math.max(0, ...items.map(n => n.seq)), unread: items.filter(n => !n.read).length } })
    })
    await page.route('**/api/v1/notifications/**', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      marked.push(new URL(route.request().url()).pathname)
      items = items.map(n => ({ ...n, read: true }))
      return route.fulfill({ status: 204 })
    })
    await page.route('**/api/v1/auth/**', route => {
      const url = route.request().url()
      if (url.endsWith('/logout')) return route.fulfill({ json: { status: 'ok' },
        headers: { 'set-cookie': 'lm-signed-in=; Max-Age=0; Path=/' } })
      return route.fulfill({ json: url.endsWith('/inbox') ? [] : { token: 'fixture', email: 'member@example.test', id: 'm',
        roles: ['student'], sessions: [], displayName: '', mfa: false, analytics: false, ai: false, status: 'ok' } })
    })
    const hub = await mockHub(page, 'notifications')
    await page.goto(base, { waitUntil: 'networkidle' })
    const bell = page.locator('header .bell')
    await bell.waitFor()
    await page.locator('header .bell .count').waitFor()
    assert.equal(hub.negotiations, 1)
    await until(() => hub.sockets.length === 1, 'socket')
    await noOverflow(page)
    await bell.click()
    await page.locator('.notices .link[data-state=online]').waitFor()
    await page.locator('.notices li[data-read=false]').waitFor()
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/notices-' + width + '.png' })

    // Duplicate and stale signals do not refetch. A newer sequence does, even after a gap.
    await until(() => fetches >= 1, 'initial fetch')
    let before = fetches
    hub.send('Notice', { v: 1, seq: 1, id: item(1).id, kind: 'role-invited' })
    hub.send('Notice', { v: 2, seq: 9, id: item(1).id, kind: 'role-invited' })
    await page.waitForTimeout(400)
    assert.equal(fetches, before)
    items = [item(3, false, 'session-ended'), ...items]
    hub.send('Notice', { v: 1, seq: 3, id: item(3).id, kind: 'session-ended' })
    await until(() => fetches === before + 1, 'refetch after newer signal')
    hub.send('Notice', { v: 1, seq: 3, id: item(3).id, kind: 'session-ended' })
    await page.waitForTimeout(400)
    assert.equal(fetches, before + 1)
    await page.locator('.notices li').nth(1).waitFor()

    // A dropped socket reconnects through negotiation and refreshes state to recover missed events.
    before = fetches
    items = [item(4, false, 'role-changed'), ...items]
    hub.drop()
    await until(() => hub.negotiations === 2 && hub.sockets.length === 2, 'reconnect')
    await until(() => fetches > before, 'state refresh after reconnect')
    await page.locator('.notices li').nth(2).waitFor()
    await page.locator('.notices .link[data-state=online]').waitFor()
    await page.locator('.notices button.text').first().click()
    await until(() => marked.includes('/api/v1/notifications/read-all'), 'mark all read')
    await until(async () => await page.locator('.notices li[data-read=false]').count() === 0, 'all read')
    await audit(page)
    await page.keyboard.press('Escape')

    // Logout disposal: the client stops its socket before navigation and does not reconnect afterwards.
    await page.goto(base + '/me/settings', { waitUntil: 'networkidle' })
    await until(() => hub.sockets.length === 3, 'settings socket')
    const closedBefore = hub.closed
    const negotiated = hub.negotiations
    await page.locator('.account > button').last().click()
    await page.waitForURL('**/auth/sign-in')
    await until(() => hub.closed > closedBefore, 'socket disposed on logout')
    await page.waitForLoadState('networkidle')
    assert.equal(hub.negotiations, negotiated)
    assert.equal(await page.locator('.bell').count(), 0)

    // Revocation from the server ends the session view without retrying.
    await page.context().addCookies([{ url: base, name: 'lm-signed-in', value: '1' }])
    await page.goto(base, { waitUntil: 'networkidle' })
    await until(() => hub.sockets.length === 4, 'fresh socket')
    status = 401
    hub.send('Revoked')
    await page.locator('header .bell').waitFor({ state: 'detached' })
    assert.ok(!(await page.evaluate(() => document.cookie)).includes('lm-signed-in=1'))
    await page.waitForTimeout(400)
    assert.equal(hub.negotiations, 4)
    assert.doesNotMatch(await page.locator('body').innerText(), /private diagnostics/)
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log('Notification drawer, dedupe, reconnect refresh, logout disposal, revocation and axe passed')
}

async function sourceGovernance() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(8000)
    const cookies = [{ url: base, name: 'lm-signed-in', value: '1' }]
    if (width === 768) cookies.push({ url: base, name: 'lm-language', value: 'bn' }, { url: base, name: 'lm-theme', value: 'dark' })
    await page.context().addCookies(cookies)
    let allowed = true, decisions = [], submitted = [], linked = []
    const programmeId='50000000-0000-0000-0000-000000000001'
    const institutionId='70000000-0000-0000-0000-000000000001'
    const row = { id: '11111111-1111-1111-1111-111111111111', code: 'synthetic-register', name: 'Synthetic register',
      publisher: 'Publisher', destination: 'XA', institutionId: null, state: 'pending', latestRevision: 1,
      approvedRevision: null, reviewBy: null, nextRun: null, version: 7 }
    const terms = { licence: 'Synthetic licence', licenceUrl: 'https://register.example.test/licence', attribution: 'Synthetic',
      allowedUrls: ['https://register.example.test/open'], requestsPerMinute: 6, concurrency: 1, method: 'permitted-page',
      languages: ['en'], fields: ['tuition'], categories: ['fees'], cycles: [2026], refreshHours: 168,
      evidenceUrl: 'https://register.example.test/licence', evidenceHash: 'a'.repeat(64) }
    await page.route('**/api/v1/auth/admin/workspace*', route => route.fulfill({ json: {
      sections: ['dashboard', 'sources', 'coverage'], users: 1, sessions: 1, invitations: 0,
      roles: [], notice: '', showNotice: false, rows: [], more: false } }))
    await page.route('**/api/v1/auth/csrf', route => route.fulfill({ json: { token: 'fixture' } }))
    await page.route('**/api/v1/notifications*', route => route.fulfill({ json: { items: [], latest: 0, unread: 0 } }))
    await page.route(/\/api\/v1\/sources(\?.*)?$/, route => {
      if (route.request().method() === 'POST') {
        assert.equal(route.request().headers()['x-csrf'], 'fixture')
        submitted.push(route.request().postDataJSON())
        return route.fulfill({ status: 409, json: { status: 409, reason: 'duplicate-code', id: null } })
      }
      return allowed ? route.fulfill({ json: { items: [row], more: false, canSubmit: true, canReview: true } }) : route.fulfill({ status: 403 })
    })
    await page.route('**/api/v1/sources/' + row.id, route => route.fulfill({ json: { source: row,
      revisions: [{ number: 1, terms, submittedBy: row.id, at: '2026-12-19T10:00:00Z' }],
      decisions: [{ action: 'submit', revision: 1, actor: row.id, note: '', at: '2026-12-19T10:00:00Z' }],
      fields: [], canSubmit: true, canReview: true } }))
    await page.route('**/api/v1/sources/*/decisions', route => {
      decisions.push(route.request().postDataJSON())
      return route.fulfill({ status: 403, json: { status: 403, reason: 'independent-reviewer-required', id: null } })
    })
    await page.route('**/api/v1/sources/*/fields', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      linked.push(route.request().postDataJSON())
      return route.fulfill({ status: 201, json: { status: 201, reason: '', id: row.id } })
    })
    await page.route('**/api/v1/sources/coverage*', route => route.fulfill({ json: { total: 1, live: 0, more: false, items: [
      { destination: 'XA', institutionId, institutionName: 'Example University', category: 'fees', cycle: 2026, sources: 1, verifiedSources: 0,
        fields: 0, liveFields: 0, status: 'unverified' }] } }))
    await mockHub(page, 'notifications')
    page.on('dialog', dialog => dialog.accept())
    await page.goto(base + '/admin/data/rights', { waitUntil: 'networkidle' })
    await page.locator('.desk .sources li button').click()
    await page.locator('.desk .source input[name=note]').fill('Synthetic review')
    await page.locator('.desk .source button[value=approve]').waitFor()
    await page.locator('.desk .source input[name=reviewBy]').fill('2027-01-31')
    await page.locator('.desk .source button[value=approve]').click()
    await page.locator('.desk .source [role=status]:not(:empty)').waitFor()
    await until(() => decisions.length === 1, 'decision request')
    assert.deepEqual(decisions[0], { version: 7, action: 'approve', revision: 1, reviewBy: '2027-01-31', note: 'Synthetic review' })
    await page.locator('.desk .new-source summary').click()
    const form = page.locator('.desk .new-source form')
    for (const [name, value] of Object.entries({ code: 'second-register', name: 'Second', publisher: 'Publisher', destination: 'xa',
      licence: 'Synthetic', licenceUrl: terms.licenceUrl, attribution: 'Synthetic', allowedUrls: terms.allowedUrls[0],
      fields: 'name, tuition', cycles: '2026', evidenceUrl: terms.evidenceUrl, evidenceHash: terms.evidenceHash }))
      await form.locator('[name=' + name + ']').fill(value)
    await form.locator('input[value=fees]').check()
    await form.locator('input[name=retainSnapshots]').check()
    await form.locator('input[name=allowAiExtraction]').check()
    await form.locator('button').click()
    await until(() => submitted.length === 1, 'source submission')
    assert.equal(submitted[0].destination, 'XA')
    assert.deepEqual(submitted[0].terms.fields, ['name', 'tuition'])
    assert.equal(submitted[0].terms.retainSnapshots, true)
    assert.equal(submitted[0].terms.allowBrowser, false)
    assert.equal(submitted[0].terms.allowAiExtraction, true)
    await page.locator('.desk .sources > [role=status]:not(:empty)').waitFor()
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/rights-' + width + '.png', fullPage: true })
    row.state='verified'
    row.approvedRevision=1
    await page.reload({waitUntil:'networkidle'})
    const evidenceForm=page.locator('.desk .source form:has(input[name=programmeId])')
    await page.locator('.desk .source details:has(input[name=programmeId]) > summary').click()
    for(const [name,value] of Object.entries({programmeId,programmeRevision:'1',fieldInstitution:institutionId,
      subject:'Programme tuition',value:'EUR 900',evidenceUrl:terms.allowedUrls[0],evidenceHash:terms.evidenceHash,
      pointer:'Row 2',checkedOn:'2026-01-01'}))
      await evidenceForm.locator('[name='+name+']').fill(value)
    await evidenceForm.getByRole('button').click()
    await until(()=>linked.length===1,'programme evidence submission')
    assert.deepEqual([linked[0].programmeId,linked[0].programmeRevision,linked[0].institutionId],[programmeId,1,institutionId])
    await page.goto(base + '/admin/data/coverage', { waitUntil: 'networkidle' })
    await page.locator('.desk .matrix td .state').waitFor()
    await page.getByText('Example University').waitFor()
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/coverage-' + width + '.png', fullPage: true })
    allowed = false
    await page.goto(base + '/admin/data/rights', { waitUntil: 'networkidle' })
    await page.locator('.desk [role=alert]').waitFor()
    assert.equal(await page.locator('.desk .sources').count(), 0)
    assert.equal((await page.goto(base + '/admin/data/unknown')).status(), 404)
    await page.close()
  }
  console.log('Source rights, coverage matrix, denial and axe passed')
}

async function countryExpansion() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 880 } })
    let denied = false
    let unavailable = true
    const empty = code => ({
      code, name: code, focus: 'Verify the local authority', groups: [], sources: 0, approved: 0, scheduled: 0,
      pending: 0, reconciled: 0, failedRuns: 0, lastCapture: null, nextRightsReview: null, state: 'no-sources', fieldGroups: [],
    })
    const countries = [
      { ...empty('AL'), name: 'Albania', groups: ['Test region'], sources: 1, approved: 1, scheduled: 1,
        pending: 1, state: 'awaiting-review', lastCapture: '2026-12-20T12:00:00Z', nextRightsReview: '2027-01-20',
        fieldGroups: [{ category: 'fees', pending: 1, reconciled: 0 }] },
      { ...empty('VA'), name: 'Vatican City / Holy See' },
      ...Array.from({ length: 49 }, (_, i) => empty('Fixture-' + (i + 1))),
    ]
    await mockHub(page, 'notifications')
    await page.route('**/api/v1/auth/admin/workspace*', route => route.fulfill({ json: {
      sections: ['dashboard', 'sources', 'coverage', 'expansion', 'reconciliation'], users: 1, sessions: 1, invitations: 0,
      notice: '', showNotice: false, roles: [], rows: [], more: false,
    } }))
    await page.route('**/api/v1/country-connectors/coverage', route => {
      if (denied) return route.fulfill({ status: 403 })
      if (unavailable) return route.fulfill({ status: 503 })
      return route.fulfill({ json: { countries, groups: ['Test region'] } })
    })
    await page.route('**/api/v1/extraction/reviews*', route => {
      assert.equal(new URL(route.request().url()).searchParams.get('country'), 'AL')
      return route.fulfill({ json: { items: [], more: false, canApprove: true, canStage: false } })
    })
    await page.goto(base + '/admin/data/expansion')
    await page.getByText('The country queue is unavailable.').waitFor()
    unavailable = false
    await page.getByRole('button', { name: 'Retry' }).click()
    await page.getByText('51 / 51 destinations').waitFor()
    assert.equal(await page.locator('.expansion-country').count(), 51)
    await page.getByLabel('Find a country').fill('Holy See')
    await page.getByText('1 / 51 destinations').waitFor()
    await page.locator('.expansion-country summary').click()
    await page.locator('.expansion-country').getByText('No registered sources', { exact: true }).waitFor()
    await page.getByLabel('Find a country').fill('none found')
    await page.getByText('No countries match these filters.').waitFor()
    await page.getByLabel('Find a country').fill('')
    await page.getByLabel('Group').selectOption('Test region')
    await page.getByLabel('Workflow status').selectOption('awaiting-review')
    await page.getByText('1 / 51 destinations').waitFor()
    await page.locator('.expansion-country summary').click()
    await page.getByText('Next rights review').waitFor()
    await audit(page)
    await noOverflow(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/country-expansion-' + width + '.png' })
    await page.getByRole('link', { name: 'Review imports' }).click()
    await page.getByText('Show all countries').waitFor()
    await page.getByText('No extraction proposals yet.').waitFor()
    denied = true
    await page.goto(base + '/admin/data/expansion')
    await page.getByRole('alert').getByText('Access denied. Check your role and MFA.').waitFor()
    await page.close()
  }
  console.log('Country expansion zero-source rows, filtering, review navigation, retry, denial and axe passed')
}

async function dataQuality() {
  for (const [width, theme] of [[360, 'light'], [360, 'dark'], [768, 'light'], [1440, 'light']]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    await page.context().addCookies([{ name: 'lm-theme', value: theme, url: base }])
    await mockHub(page, 'notifications')
    const id = 'b0000000-0000-4000-8000-000000000010'
    const at = '2026-12-20T12:00:00Z'
    let held = true
    let resolved = false
    let denied = false
    await page.route('**/api/v1/auth/admin/workspace*', route => route.fulfill({ json: {
      sections: ['dashboard', 'quality', 'reconciliation'], users: 1, sessions: 1, invitations: 0,
      notice: '', showNotice: false, roles: [], rows: [], more: false,
    } }))
    await page.route('**/api/v1/auth/csrf', route => route.fulfill({ json: { token: 'fixture' } }))
    await page.route('**/api/v1/data-quality*', route => denied ? route.fulfill({ status: 403 }) : route.fulfill({ json: {
      canReview: true, moreSources: false, moreHistory: false, moreReports: false,
      sources: [{ sourceId: id, name: 'Quality fixture', country: 'AL', category: 'fees', cycle: 2026,
        held, recoverable: held, status: held ? 'recoverable' : 'released', lastGoodCount: 10,
        observedCount: 10, lastGoodAt: at, nextCheck: at, scheduled: true, version: 4 }],
      history: [{ id, sourceId: id, category: 'fees', cycle: 2026, status: 'held', reason: 'record-drop',
        records: 2, previousRecords: 10, missing: 8, at }],
      reports: [{ id, programmeId: id, area: 'fees', description: 'Fee differs from official notice.', at,
        resolvedAt: resolved ? at : null, resolution: resolved ? 'Checked the official notice.' : null }],
    } }))
    await page.route('**/api/v1/data-quality/**/release', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      assert.deepEqual(route.request().postDataJSON(), { note: 'Rechecked coverage.', version: 4 })
      held = false
      return route.fulfill({ status: 204 })
    })
    await page.route('**/api/v1/data-quality/reports/*/resolve', route => {
      assert.deepEqual(route.request().postDataJSON(), { note: 'Checked the official notice.' })
      resolved = true
      return route.fulfill({ status: 204 })
    })
    await page.goto(base + '/admin/data/quality')
    await page.getByText('Previously verified records remain available while the source is checked.').waitFor()
    await audit(page)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/data-quality-' + width + '-' + theme + '.png', fullPage: true })
    await page.getByLabel('Recovery decision note').fill('Rechecked coverage.')
    await page.getByRole('button', { name: 'Lift publication hold' }).click()
    await page.getByText('Hold lifted', { exact: true }).waitFor()
    await page.getByLabel('Correction or dismissal reason').fill('Checked the official notice.')
    await page.getByRole('button', { name: 'Resolve report' }).click()
    await page.getByText(/Resolved.*Checked the official notice/).waitFor()
    denied = true
    await page.reload()
    await page.getByRole('alert').getByText('Access denied. Check your role and MFA.').waitFor()
    await page.close()
  }
  console.log('Data quality recovery, error triage, denial and axe passed')
}

async function reconciliation() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const id = 'b0000000-0000-4000-8000-000000000001'
    let version = 1
    let state = 'pending'
    let target = null
    let deny = false
    const decisions = []
    const digest = 'b'.repeat(64)
    const row = () => ({
      id, destination: 'DE', name: 'Computer Science', campus: 'North', cycle: 2026, category: 'fees',
      state, sourceRevision: 2, version, target,
    })
    await mockHub(page, 'notifications')
    await page.route('**/api/v1/auth/admin/workspace*', route => route.fulfill({ json: {
      sections: ['dashboard', 'sources', 'coverage', 'reconciliation'], users: 1, sessions: 1, invitations: 0,
      notice: '', showNotice: false, roles: [], rows: [], more: false,
    } }))
    await page.route('**/api/v1/auth/csrf', route => route.fulfill({ json: { token: 'fixture' } }))
    await page.route(/\/api\/v1\/extraction\/reviews(?:\/[^?]*)?(?:\?.*)?$/, async route => {
      const request = route.request()
      const pathname = new URL(request.url()).pathname
      if (deny) return route.fulfill({ status: 403 })
      if (pathname.endsWith('/decisions')) {
        const body = request.postDataJSON()
        decisions.push(body.action)
        if (body.action === 'approve' && !body.acceptConflicts)
          return route.fulfill({ status: 409, json: { reason: 'review-conflict' } })
        if (body.action === 'merge') { target = id; state = 'resolved' }
        if (body.action === 'approve') state = 'approved'
        if (body.action === 'rollback') state = 'rolled-back'
        version++
        return route.fulfill({ status: 204 })
      }
      if (pathname.endsWith(id)) return route.fulfill({ json: {
        review: row(), canApprove: true, targetVersion: target ? 3 : null, withdrawn: false,
        evidenceUrl: 'https://registry.example.test/fees', digest, capturedAt: '2026-12-20T10:00:00Z',
        identity: [{ field: 'campus', original: 'North', evidence: { locator: 'csv/2/3', start: 0, length: 5, digest } }],
        fields: [{ field: 'tuition', value: 'EUR 1500', original: '1.500,00 EUR', confidence: 95, issue: null,
          evidence: { locator: 'csv/2/5', start: 0, length: 12, digest } }],
        matches: [{ id, name: 'Computer Science', campus: 'North', reason: 'scoped-alias' }],
        current: target ? [{ field: 'tuition', value: state === 'approved' ? 'EUR 1500' : 'EUR 1200', override: false }] : [],
        history: decisions.map(action => ({ action, at: '2026-12-20T10:00:00Z', note: 'Check the source', actor: id })),
      } })
      if (request.method() === 'POST') return route.fulfill({ json: { reviews: [id], replay: true } })
      await route.fulfill({ json: { items: [row()], more: false, canApprove: true, canStage: true } })
    })
    await page.goto(base + '/admin/data/reconciliation')
    await page.getByRole('button', { name: /Computer Science/ }).click()
    const detail = page.getByRole('article', { name: 'Computer Science' })
    await detail.getByLabel('Decision reason').fill('Campus and alias match')
    await detail.getByRole('button', { name: 'Merge with match' }).click()
    await detail.getByText('EUR 1200').waitFor()
    await detail.getByText('Original wording and evidence span').click()
    await detail.getByText('1.500,00 EUR').waitFor()
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/reconciliation-' + width + '.png', fullPage: true })
    await detail.getByLabel('Decision reason').fill('Fee change verified')
    await detail.getByRole('button', { name: 'Approve', exact: true }).click()
    await page.getByText('Confirm the conflicting values after reading the evidence.').waitFor()
    await detail.getByLabel('Accept proposed values for unprotected conflicts').check()
    await detail.getByRole('button', { name: 'Approve', exact: true }).click()
    await detail.getByRole('button', { name: 'Roll back latest decision' }).waitFor()
    await detail.getByLabel('Decision reason').fill('Previous fee restored')
    await detail.getByRole('button', { name: 'Roll back latest decision' }).click()
    await detail.getByText(/Rolled back/).waitFor()
    assert.deepEqual(decisions, ['merge', 'approve', 'approve', 'rollback'])
    await page.getByText('Stage a snapshot').click()
    await page.getByLabel('Acquisition run ID').fill(id)
    await page.getByLabel('Academic cycle').fill('2026')
    await page.getByLabel('Source column').fill('tuition')
    await page.getByLabel('Approved field').fill('tuition')
    await page.getByRole('button', { name: 'Extract proposals' }).click()
    await page.getByText('Existing reviews reused.').waitFor()
    await audit(page)
    deny = true
    await page.reload()
    await page.getByRole('alert').getByText('Access denied or source rights changed.').waitFor()
    await page.close()
  }
  console.log('Reconciliation stage, fee conflict, merge, approval, rollback, denial and axe passed')
}

async function jobMonitor() {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    page.setDefaultTimeout(8000)
    const cookies = [{ url: base, name: 'lm-signed-in', value: '1' }]
    if (width === 768) cookies.push({ url: base, name: 'lm-language', value: 'bn' }, { url: base, name: 'lm-theme', value: 'dark' })
    await page.context().addCookies(cookies)
    let allowed = true, fetches = 0, replays = []
    let snapshot = { version: 'a1', pending: 1, running: 0, completed: 4, failed: 1, recent: [
      { key: 'invalidate:synthetic', kind: 'InvalidatePages', state: 'failed', attempts: 5, replays: 0, due: '2026-12-19T10:00:00Z', finished: '2026-12-19T10:01:00Z', error: 'Synthetic' },
      { key: 'country:synthetic:2', kind: 'CountryChanged', state: 'completed', attempts: 1, replays: 0, due: '2026-12-19T09:00:00Z', finished: '2026-12-19T09:00:01Z', error: null }] }
    await page.route('**/api/v1/auth/admin/workspace*', route => route.fulfill({ json: {
      sections: allowed ? ['dashboard', 'permissions', 'jobs'] : ['dashboard', 'permissions'], users: 1, sessions: 1, invitations: 0,
      roles: [], notice: '', showNotice: false, rows: [], more: false } }))
    await page.route('**/api/v1/auth/csrf', route => route.fulfill({ json: { token: 'fixture' } }))
    await page.route('**/api/v1/notifications*', route => route.fulfill({ json: { items: [], latest: 0, unread: 0 } }))
    await page.route('**/api/v1/realtime/jobs', route => {
      fetches++
      return allowed ? route.fulfill({ json: snapshot }) : route.fulfill({ status: 403 })
    })
    await page.route('**/api/v1/realtime/jobs/replay', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      replays.push(route.request().postDataJSON().key)
      return route.fulfill({ status: 204 })
    })
    await mockHub(page, 'notifications')
    const jobs = await mockHub(page, 'jobs', () => allowed)
    page.on('dialog', dialog => dialog.accept())
    const wrong = await page.goto(base + '/admin/access/jobs')
    assert.equal(wrong.status(), 404)
    await page.goto(base + '/admin/operations/jobs', { waitUntil: 'networkidle' })
    await page.locator('.desk .live[data-state=online]').waitFor()
    await page.locator('.desk .state[data-state=failed]').waitFor()
    await page.locator('.desk aside .bell').waitFor()
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({ path: process.env.LM_SCREENSHOTS + '/jobs-' + width + '.png', fullPage: true })
    let before = fetches
    jobs.send('Jobs', { v: 1, version: 'a1' })
    await page.waitForTimeout(400)
    assert.equal(fetches, before)
    snapshot = { ...snapshot, version: 'b2', running: 1, pending: 0 }
    jobs.send('Jobs', { v: 1, version: 'b2' })
    await until(() => fetches === before + 1, 'job refetch')
    await page.locator('.desk .metrics.jobs div').nth(1).getByText(width === 768 ? '১' : '1').waitFor()
    jobs.send('Jobs', { v: 1, version: 'b2' })
    await page.waitForTimeout(400)
    assert.equal(fetches, before + 1)
    await page.locator('.desk .jobs li button').click()
    await until(() => replays.length === 1, 'replay request')
    assert.deepEqual(replays, ['invalidate:synthetic'])
    await page.locator('.desk .jobs [role=status]:not(:empty)').waitFor()
    // Losing the role: the server sends Revoked and every refetch is denied.
    allowed = false
    jobs.send('Revoked')
    await page.locator('.desk [role=alert]').waitFor()
    assert.equal(await page.locator('.desk .jobs li').count(), 0)
    await audit(page)
    await page.close()
  }
  console.log('Live job monitor version dedupe, replay, revocation and axe passed')
}

try {
  await articles(browser, base, audit, noOverflow)
  await planner(browser, base, audit, noOverflow)
  await costs(browser, base, audit, noOverflow)
  await calendar(browser, base, audit, noOverflow)
  await scholarships(browser, base, audit, noOverflow)
  await shortlists(browser, base, audit, noOverflow)
  await grades(browser, base, audit, noOverflow)
  await ssr()
  for (const width of [360, 768, 1440]) await view(width)
  await searchAndErrors()
  await eligibility()
  await liveUpdates()
  await jobMonitor()
  await sourceGovernance()
  await countryExpansion()
  await reconciliation()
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
  for (const width of [360,768,1440]) {
    const page = await browser.newPage({ viewport:{ width,height:900 } })
    const bn = width === 768
    if (bn) await page.context().addCookies([
      { url:base, name:'lm-language', value:'bn' }, { url:base, name:'lm-theme', value:'dark' }
    ])
    const seed = { code:'AL', name:'Albania', territoryCode:'AL', coverage:'unverified', facts:null, revision:1 }
    const id = '00000000-0000-0000-0000-000000000010'
    const profile = { id,destinationCode:'AL',revision:2,coverage:'verified', facts:{
      names:[{ language:'en',name:'Example University' },{ language:'bn',name:'উদাহরণ বিশ্ববিদ্যালয়' }],
      ownership:'Example',officialDomains:[],externalIds:[],accreditation:[],
      campuses:[
        { id:'1',destinationCode:'AL',cityCode:'north',names:[{ language:'en',name:'North Campus' }] },
        { id:'2',destinationCode:'AL',cityCode:'south',names:[{ language:'en',name:'South Campus' }] }
      ],
      evidence:{ url:'https://registry.example.test',checkedOn:'2026-01-01',note:'Synthetic browser fixture' }
    } }
    let edit = false
    await page.route('**/api/v1/catalogue/**', route => {
      const url = new URL(route.request().url())
      const path = url.pathname
      if (!edit && path.includes('/admin/')) return route.fulfill({status:403})
      if (path.endsWith('/access')) return route.fulfill({json:{edit:true,publish:false}})
      if (path.endsWith('/destinations/AL')) return route.fulfill({json:seed})
      if (path.endsWith('/destinations')) return route.fulfill({json:{items:[seed],next:null}})
      if (path.endsWith('/institutions/' + id)) return route.fulfill({json:profile})
      return route.fulfill({json:{items:[profile],next:null}})
    })
    await page.goto(base+'/countries')
    await page.locator('.cat-list a').click()
    await page.locator('.catalogue [role=status]').filter({hasText:bn?'যাচাই বাকি':'Verification pending'}).waitFor()
    assert.equal(await page.locator('.cat-details').count(),0)
    await audit(page)
    await page.goto(base+'/universities')
    await page.locator('.cat-list a').click()
    await page.getByText('North Campus').waitFor()
    await page.getByText('South Campus').waitFor()
    assert.equal(await page.locator('h1').textContent(),bn?'উদাহরণ বিশ্ববিদ্যালয়':'Example University')
    await noOverflow(page)
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/university-'+width+'.png',fullPage:true})
    await page.goto(base+'/admin/directory/countries')
    await page.locator('.cat-admin [role=alert]').waitFor()
    edit = true
    await page.reload()
    await page.locator('.cat-list button').first().click()
    await page.locator('.cat-edit input[name=code]').waitFor()
    assert.equal(await page.locator('.cat-edit button[value=verified]').count(),0)
    await page.locator('.cat-edit input[type=checkbox]').check()
    await page.locator('.cat-fields fieldset').first().getByRole('button').click()
    await audit(page)
    if (process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/destination-editor-'+width+'.png',fullPage:true})
    await page.close()
  }
  console.log('Destination coverage, multilingual campuses, editor permissions and axe passed')
  for (const width of [360,768,1440]) {
    const page=await browser.newPage({viewport:{width,height:900}})
    const bn=width===768
    if(bn) await page.context().addCookies([
      {url:base,name:'lm-language',value:'bn'}, {url:base,name:'lm-theme',value:'dark'}
    ])
    const id='50000000-0000-0000-0000-000000000001'
    const toeflId='50000000-0000-0000-0000-000000000002'
    const source={officialSource:'https://evidence.example.test',checkedOn:'2025-12-01'}
    const institution={id:'70000000-0000-0000-0000-000000000001',name:'Example University',destination:'DE'}
    const department={id:'80000000-0000-0000-0000-000000000001',institutionId:institution.id,name:'Engineering'}
    const programme={id,title:'Integrated engineering',year:2026,revision:1,publishedRevision:1,department,institution,archived:false}
    const science={...programme,id:toeflId,title:'Integrated science',department:{...department,name:'Science'}}
    const round=(id,name,rolling)=>({id,name,closed:false,category:'non-eu',portal:'https://apply.example.test/'+id,source,
      deadline:{wording:rolling?'Until places fill':'15 July, 17:00',rolling,localCutoff:rolling?null:'2099-07-15T17:00',zoneId:rolling?null:'Europe/Paris',offsetMinutes:null,precision:rolling?null:1}})
    const draft={
      title:programme.title,academicYearStart:2026,level:2,modality:0,durationMonths:60,language:'English',
      requiredCredits:{amount:300,system:'ECTS'},field:{code:'061',name:'Computing'},source,
      categories:[{code:'non-eu',label:'Non-EU'}],specializations:[],
      fees:[{name:'Tuition',amount:14000,currency:'EUR',basis:'Academic year',category:'non-eu',source}],
      rules:[{kind:0,category:'non-eu',specializationId:null,minimum:7,scale:'IELTS',wording:'Engineering rule',source,
        bands:{listening:null,reading:null,writing:6,speaking:null}}],exceptions:[],
      intakes:[
        {id:'current',name:'Current intake',successor:null,rounds:[round('fixed','Round one',false),round('rolling','Rolling call',true)]},
        {id:'old',name:'Superseded intake',successor:'current',rounds:[round('old-call','Old call',true)]},
      ],
    }
    const dates=[{id:'fixed',cutoffUtc:'2099-07-15T15:00:00Z'},{id:'rolling',cutoffUtc:null},{id:'old-call',cutoffUtc:null}]
    let staff=false
    let saves=0
    await page.route('**/api/v1/auth/csrf',route=>route.fulfill({json:{token:'fixture'}}))
    await page.route('**/api/v1/admissions/**',route=>{
      const path=new URL(route.request().url()).pathname
      if(path.includes('/admin/')&&!staff) return route.fulfill({status:403})
      if(path.endsWith('/access')) return route.fulfill({json:{edit:true,publish:false}})
      if(path.endsWith('/evidence')) {
        assert.equal(new URL(route.request().url()).searchParams.get('revision'),'1')
        return route.fulfill({json:[{fieldId:id,category:'fees',field:'tuition',value:'EUR 14000',
          url:'https://evidence.example.test/tuition',hash:'a'.repeat(64),pointer:'Tuition table',checkedOn:'2025-12-01',
          attribution:'Example registry',sourceRevision:2,freshness:'stale'}]})
      }
      if(path.endsWith('/history')) return route.fulfill({json:[1]})
      if(path.endsWith('/publications')) return route.fulfill({json:[{revision:1,action:'publish',at:'2026-01-01T00:00:00Z',current:true}]})
      if(path.endsWith('/simulate')) {
        assert.equal(route.request().headers()['x-csrf'],'fixture')
        assert.equal(route.request().postDataJSON().revision,1)
        return route.fulfill({json:{ programme:id,title:programme.title,academicYear:2026,revision:1,engineVersion:1,
          ageRelevant:false,status:'needs-review',preferredMatched:0,explanations:[{metric:'ielts',importance:'hard',status:'needs-review',
            reason:'missing-evidence',requirement:'Engineering rule',sources:[source]}] }})
      }
      if(path.endsWith('/programmes')) return route.fulfill({json:{items:[programme,science],next:null}})
      if(path.endsWith('/'+toeflId)) return route.fulfill({json:{programme:science,dates,draft:{...draft,
        fees:[{...draft.fees[0],amount:9200}],rules:[{...draft.rules[0],kind:1,minimum:92,scale:'TOEFL',bands:null,wording:'Science rule'}]}}})
      if(route.request().method()==='PUT') {
        assert.equal(route.request().headers()['x-csrf'],'fixture')
        const data=route.request().postDataJSON()
        assert.equal(data.expectedRevision,1)
        assert.equal(data.action,'draft')
        assert.equal(data.draft.title,'Updated engineering')
        saves++
        return route.fulfill({json:{programme:{...programme,revision:2,title:data.draft.title},draft:data.draft,dates}})
      }
      return route.fulfill({json:{programme,draft,dates}})
    })
    await page.goto(base+'/programmes')
    await page.getByRole('link',{name:programme.title}).click()
    await page.getByRole('heading',{name:programme.title}).waitFor()
    assert.equal(new URL(await page.locator('a.share-public').getAttribute('href')).searchParams.get('text').split('\n')[1],new URL(page.url()).origin+new URL(page.url()).pathname)
    await page.locator('.programme-tabs a').nth(1).click()
    await page.getByText('Engineering rule').waitFor()
    await page.locator('.programme-tabs a').nth(2).click()
    await page.getByText('EUR 14000').waitFor()
    await page.goto(base+'/programmes/'+toeflId+'/requirements')
    await page.getByText('Science rule').waitFor()
    assert.equal(await page.getByText('Engineering rule').count(),0)
    await page.locator('.programme-tabs a').nth(2).click()
    await page.getByText('EUR 9200').waitFor()
    await page.goto(base+'/programmes/'+id+'/apply')
    await page.locator('a[href="https://apply.example.test/rolling"]').waitFor()
    assert.equal(await page.locator('a[href="https://apply.example.test/old-call"]').count(),0)
    await audit(page)
    await noOverflow(page)
    if(process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/programme-'+width+'.png',fullPage:true})
    await page.locator('.programme-tabs a').last().click()
    await page.locator('.programme-evidence a[href="https://evidence.example.test/tuition"]').waitFor()
    await page.getByText(bn ? 'অফিসিয়াল উৎসে যাচাই করুন। এই প্রমাণের পুনর্যাচাইয়ের সময় পেরিয়েছে।' :
      'Check with the official source. This evidence is overdue for review.').waitFor()
    await page.route('**/api/v1/data-reports', route => {
      assert.equal(route.request().headers()['x-csrf'], 'fixture')
      assert.deepEqual(route.request().postDataJSON(), { programmeId: id, area: 'fees', description: 'Official fee differs from the published amount.' })
      return route.fulfill({ status: 202, json: { status: 202, reason: '' } })
    })
    await page.getByText(bn ? 'ভুল জানান' : 'Report an error', { exact: true }).click()
    await page.getByLabel(bn ? 'যে তথ্য যাচাই করতে হবে' : 'Information to check').selectOption('fees')
    await page.getByLabel(bn ? 'সমস্যার বিবরণ' : 'Describe the issue').fill('Official fee differs from the published amount.')
    await page.getByRole('button', { name: bn ? 'প্রতিবেদন পাঠান' : 'Send report' }).click()
    await page.getByText(bn ? 'প্রতিবেদন পর্যালোচনার জন্য গৃহীত হয়েছে।' : 'Report received for review.').waitFor()
    await audit(page)
    await page.goto(base+'/admin/admissions/programmes')
    await page.locator('.programme [role=alert]').waitFor()
    staff=true
    await page.reload()
    await page.locator('.cat-list button').first().click()
    await page.locator('.cat-edit input').first().fill('Updated engineering')
    assert.equal(await page.locator('.cat-edit button[value=publish]').count(),0)
    await page.locator('.cat-edit button[value=draft]').click()
    await page.getByRole('heading',{name:'Updated engineering'}).waitFor()
    assert.equal(saves,1)
    if(process.env.LM_SCREENSHOTS) await page.screenshot({path:process.env.LM_SCREENSHOTS+'/programme-editor-'+width+'.png',fullPage:true})
    if(width===360) {
      await page.getByText('Eligibility simulator and publish history', {exact:true}).click()
      const revisionSelector = page.getByRole('combobox', {name:'Simulation revision'})
      await revisionSelector.locator('option').filter({hasText:'Current public revision'}).waitFor({state:'attached'})
      await Promise.all([page.waitForResponse(response => response.url().includes('revision=1')), revisionSelector.selectOption('1')])
      await page.getByRole('button',{name:'Simulate saved revision'}).click()
      await page.getByText('More applicant evidence is needed', {exact:false}).waitFor()
    }
    await audit(page)
    await noOverflow(page)
    await page.close()
  }
  console.log('Programme scopes, fees, application calls, draft editor and axe passed')
  await dataQuality()
} finally {
  await browser.close()
}
