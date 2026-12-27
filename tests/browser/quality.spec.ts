import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect, login } from './helpers'

async function scan(page: Page, route: string) {
  if (route.startsWith('/')) await page.goto(route, { waitUntil: 'networkidle' })
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect
    .soft(
      report.violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]),
      route,
    )
    .toEqual([])
}
test('automated accessibility checks on guest, member and admin screens', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Run the static accessibility rules once in Chromium')
  test.setTimeout(60000)
  await scan(page, '/')
  await page.getByText('Filters', { exact: true }).click()
  await scan(page, 'filter sheet')
  await scan(page, '/venue/gorg-o-mish')
  await scan(page, '/about')
  await scan(page, '/signin')
  await login(page, 'admin')
  await page.getByText('Approve', { exact: true }).first().waitFor()
  await scan(page, 'moderation')
  await scan(page, '/venue/the-moose/report')
  await scan(page, '/account')
  await page.setViewportSize({ width: 1366, height: 920 })
  await scan(page, '/')
  await page.goto('/admin', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Tonight', exact: true }).click()
  await page.locator('.edit-line').first().waitFor()
  await scan(page, 'desktop editor')
})
test('guide, venue, about and sign-in fit phone through desktop widths', async ({ page }) => {
  for (const route of ['/', '/venue/the-moose', '/about', '/signin']) {
    await page.goto(route)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 360, 390, 430, 560, 680, 850, 1024, 1120, 1366, 1920]) {
      await page.setViewportSize({ width, height: 844 })
      const { doc, clipped } = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        clipped: Array.from(
          document.querySelectorAll<HTMLElement>(
            '.metrics strong,.venue-card h2,.topbar,.price-input,main,.hero,.card-foot',
          ),
        )
          .filter((n) => n.scrollWidth - n.clientWidth > 2)
          .map((n) => n.className || n.tagName),
      }))
      expect.soft(doc, route + ' at ' + width).toBeLessThanOrEqual(width)
      expect.soft(clipped, route + ' at ' + width).toEqual([])
    }
  }
})
