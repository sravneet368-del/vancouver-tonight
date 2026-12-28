import { test, expect, type Page } from '@playwright/test'

async function login(page: Page, role: 'user' | 'admin') {
  await page.goto('./signin/')
  await page.getByLabel(/19 or older/).check()
  await page.getByRole('button', { name: 'Continue as demo ' + role }).click()
  await expect(
    page.getByRole('heading', { name: role === 'admin' ? /Curator desk/ : /My account/ }),
  ).toBeVisible()
}

test('static guest pages return the site and the requested profile without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false })
  try {
    expect((await page.goto('./'))?.ok()).toBe(true)
    await expect(page.getByRole('article')).toHaveCount(35)
    await expect(page.getByText(/Demo snapshot from/)).toBeVisible()
    expect((await page.goto('./venue/gorg-o-mish/'))?.ok()).toBe(true)
    await expect(page.getByRole('heading', { name: 'Gorg-O-Mish' })).toBeVisible()
    await expect(page.getByText('Great sound from the middle of the room.')).toBeVisible()
  } finally {
    await page.close()
  }
})

test('sample activity stays in one tab and never sends form values or cookies', async ({
  context,
  page,
  baseURL,
}) => {
  const unexpected: string[] = []
  context.on('request', (r) => {
    if (
      !r.url().startsWith(baseURL!) ||
      r.method() !== 'GET' ||
      r.url().includes('/api/') ||
      r.url().includes('example.invalid')
    )
      unexpected.push(r.url())
  })
  await login(page, 'user')
  await page.goto('./')
  await page.getByLabel('Save The Roxy', { exact: true }).click()
  await expect(page.getByLabel('Unsave The Roxy', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Unsave The Roxy', { exact: true })).toBeVisible()
  const fresh = await context.newPage()
  await fresh.goto('./admin/')
  await expect(fresh.getByRole('heading', { name: 'Admin access required' })).toBeVisible()
  await fresh.goto('./about/')
  await fresh.getByLabel('Email address').fill('test@example.invalid')
  await fresh.getByRole('button', { name: 'Join waitlist' }).click()
  await expect(fresh.getByText(/Address discarded/)).toBeVisible()
  expect(await fresh.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(
    'test@example.invalid',
  )
  await login(fresh, 'admin')
  await expect(fresh.getByRole('button', { name: 'Approve' })).toHaveCount(2)
  await fresh.close()
  expect(await context.cookies()).toEqual([])
  expect(unexpected).toEqual([])
})

test('manifest, links, offline cache and a refreshed deep link stay inside the project', async ({
  page,
  context,
  baseURL,
}) => {
  const base = new URL(baseURL!).pathname
  const manifest = await (await page.request.get('./site.webmanifest')).json()
  expect(manifest).toMatchObject({ scope: base, start_url: base, id: base })
  await page.goto('./venue/the-moose/?date=2025-12-26')
  await expect(page.getByText('Night ended · Details expired')).toBeVisible()
  // Let the initial cache install and take control before simulating a refresh.
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
  expect(scope).toBe(baseURL)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.reload()
  await expect(page.getByText('Night ended · Details expired')).toBeVisible()
  await page.getByRole('link', { name: 'View the current lineup' }).click()
  await expect(page.getByRole('article')).toHaveCount(35)
  await expect(page).toHaveURL(baseURL!)
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/Offline · Saved/)).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(35)
  } finally {
    await context.setOffline(false)
  }
})
