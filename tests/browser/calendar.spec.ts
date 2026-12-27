import { test, expect } from './helpers'
import { handle } from '../../worker/index'
import { database, request } from '../db'
import type { Page } from '@playwright/test'

// Serve the real local app with the Worker's public response at a deterministic
// Vancouver instant. No changes to the user's clock, role or Wrangler state.
test.use({ serviceWorkers: 'block' })
async function onDate(page: Page, time: string, production = false) {
  const at = Date.parse(time)
  const { env, db } = database(production)
  const { request: read } = request(env, '/api/guide', 'GET', undefined, {}, at)
  const result = await handle(read, env, undefined, at)
  const guide = await result.text()
  db.close()
  await page.clock.setFixedTime(new Date(at))
  await page.route('**/api/guide', (route) =>
    route.fulfill({ contentType: 'application/json', body: guide }),
  )
  await page.goto('/')
  await expect(page.getByRole('article')).toHaveCount(35)
}

test('Thursday venue-only seed gives a publishing time, TBC and Google-only access', async ({
  page,
}) => {
  await onDate(page, '2027-01-01T01:00Z', true)
  await expect(page.getByText('Friday list publishes Thursday evening')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fri, Jan 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.venue-card .sample')).toHaveCount(0)
  await expect(page.locator('.venue-card .rated')).toHaveCount(0)
  await page.getByRole('link', { name: 'Gorg-O-Mish' }).click()
  await expect(page.getByText('No curator verdict for this night yet.')).toBeVisible()
  await expect(page.getByText('Reports open Fri, Jan 1 in Vancouver.')).toBeVisible()
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await expect(page.getByRole('button', { name: /demo/ })).toHaveCount(0)
})

test('Sunday morning after-hours link opens the late Saturday source and can return to Friday', async ({
  page,
}) => {
  await onDate(page, '2026-12-27T13:00Z')
  await page.getByRole('button', { name: /Still out/ }).click()
  await page.getByRole('link', { name: 'Gorg-O-Mish' }).click()
  await expect(page.getByText(/Mathew Jonson/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Night source' })).toHaveAttribute(
    'href',
    'https://ra.co/events/2604198',
  )
  await page.getByRole('link', { name: 'Weekend lineup' }).click()
  await page.getByRole('button', { name: /Back to next weekend/ }).click()
  await expect(page.getByRole('button', { name: 'Fri, Jan 1' })).toHaveAttribute('aria-pressed', 'true')
})
