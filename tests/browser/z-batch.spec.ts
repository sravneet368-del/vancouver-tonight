import { test, expect, login, nav } from './helpers'
import { importHeader } from '../../shared/bulk'
import { addDays, weekend } from '../../shared/time'
import type { Guide, Account, Night } from '../../shared/types'

// Last suite. Five clearly synthetic slots exist only in the throwaway Wrangler store.
test('one 40-row curator save round-trips through local D1, with no partial writes', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 960 })
  await login(page, 'admin')
  const me = (await (await page.request.get('/api/me')).json()) as Account
  const headers = { Origin: baseURL!, 'X-VT-Request': '1', 'X-VT-CSRF': me.csrf! }
  for (let i = 1; i <= 5; i++) {
    const id = 'test-slot-' + i
    const response = await page.request.post('/api/admin/venues/' + id, {
      headers,
      data: {
        id,
        name: 'Test slot ' + i,
        area: 'Granville',
        address: 'Test only',
        vibes: [],
        genres: [],
        sources: ['https://example.invalid/local-test'],
        lastVerified: '2026-12-27',
        featured: false,
      },
    })
    expect(response.status()).toBe(200)
  }
  const guide = (await (await page.request.get('/api/guide')).json()) as Guide
  const ids = guide.venues.map((v) => v.id)
  expect(ids.length).toBe(40)
  const date = addDays(weekend().friday, 14)
  const endpoint = '/api/admin/nights?date=' + date
  const saved = async () => (await (await page.request.get(endpoint)).json()) as Night[]
  const bad = await page.request.put('/api/admin/nights', {
    headers,
    data: {
      entries: ids.map((venueId, i) => ({
        venueId,
        date,
        ...(i === 39 ? { cover: 0 } : {}),
      })),
    },
  })
  expect(bad.status()).toBe(400)
  expect(await saved()).toEqual([])
  await page.reload()
  const tab = page.getByRole('navigation', { name: 'Admin sections' })
  await tab.getByRole('button', { name: 'Tonight' }).click()
  await page.getByLabel('Choose another Friday or Saturday').fill(date)
  await page.getByRole('button', { name: 'Paste rows' }).click()
  const lines = ids.map((id) => [id, ...Array(11).fill('TBC')].join('\t'))
  await page
    .getByRole('dialog')
    .getByLabel('Rows', { exact: true })
    .fill([importHeader, ...lines].join('\n'))
  await page.getByText('Load drafts').click()
  await expect(page.getByText('40 changed')).toBeVisible()
  await nav(page, 'About').click()
  await expect(page.getByText(/Save or discard your edits in Tonight/)).toBeVisible()
  let writes = 0
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith('/api/admin/nights')) writes++
  })
  await page.getByText('Save all').click()
  await expect(page.getByText('Saved 40 venues', { exact: true })).toBeVisible()
  expect(writes).toBe(1)
  const result = await saved()
  expect(result.map((r) => r.venueId).sort()).toEqual([...ids].sort())
  expect(result.every((r) => r.date === date && r.cover === null && r.act === null)).toBe(true)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(1366)
  await tab.getByRole('button', { name: 'TBC' }).click()
  await page.getByRole('button', { name: 'Venue profiles' }).click()
  await page.getByRole('button', { name: /The Roxy/ }).click()
  await expect(page.getByRole('dialog').getByLabel('Address')).toHaveValue('932 Granville St')
})
