import { test as base, expect, type Page } from '@playwright/test'

export const test = base.extend<{ monitor: void }>({
  monitor: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('request', (request) => {
        if (!['127.0.0.1', ''].includes(new URL(request.url()).hostname))
          errors.push('Unexpected network request: ' + request.url())
      })
      await use()
      expect(errors, 'Browser errors and unexpected remote dependencies').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }
export async function login(page: Page, role: 'user' | 'admin') {
  await page.goto('/signin')
  await page.getByRole('checkbox', { name: /19 or older/ }).check()
  await page.getByRole('button', { name: 'Continue as demo ' + role }).click()
  await expect(page).toHaveURL(role === 'admin' ? /\/admin$/ : /\/account$/)
  await expect(
    page.getByRole('heading', { name: role === 'admin' ? /Curator desk/ : /My account/ }),
  ).toBeVisible()
  const dismiss = page.getByRole('button', { name: 'Dismiss message' })
  if (await dismiss.isVisible()) await dismiss.click()
}
export async function visual(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  expect(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
    name + ' should not scroll sideways',
  ).toBe(true)
  if (process.env.TAKE_SHOTS === '1')
    await page.screenshot({ path: 'docs/screenshots/' + name + '.png', caret: 'initial' })
}
export const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link', { name, exact: true })
