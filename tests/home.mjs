import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'

const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const width of [360, 768, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (!response.ok() && response.request().resourceType() === 'image') errors.push(response.url())
    })
    await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' })
    await page.addScriptTag({ path: axe })
    await page.keyboard.press('Tab')
    const toggle = page.getByRole('button', { name: 'Dark mode' })
    assert.ok(await toggle.evaluate(element => element === document.activeElement))
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.keyboard.press('Space')
      await page.locator('[data-theme="' + theme + '"]').waitFor()
      assert.equal(await toggle.getAttribute('aria-pressed'), String(theme === 'dark'))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const logo = page.locator('footer [role=img]')
      assert.equal(await logo.isVisible(), width >= 560)
      assert.equal(await page.locator('footer small').isVisible(), width < 560)
      if (width >= 560) {
        const image = await logo.evaluate(element => getComputedStyle(element).backgroundImage)
        assert.ok(image.includes(theme === 'dark' ? 'LogicMaple-2D' : 'LogicMaple-3D'), image)
      }
      const violations = await page.evaluate(async () => (await window.axe.run()).violations
        .map(rule => [rule.id, rule.nodes.map(node => node.target)]))
      assert.deepEqual(violations, [])
      console.log(width, theme, 'passed')
    }
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/#guide')
    for (const details of await page.locator('details').all()) {
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      assert.ok(await details.locator('p').isVisible())
      await page.keyboard.press('Space')
      assert.ok(await details.locator('p').isHidden())
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
