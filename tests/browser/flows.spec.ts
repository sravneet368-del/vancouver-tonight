import { test, expect, login, nav } from './helpers'
import { addDays, weekend } from '../../shared/time'
import { importHeader } from '../../shared/bulk'

test('guest search, night switch, filters with explicit unknowns, saved gate and waitlist', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('article').last().scrollIntoViewIfNeeded()
  await expect(page.getByText('Demo data')).toBeInViewport()
  await page.evaluate(() => window.scrollTo(0, 0))
  const search = page.getByRole('searchbox')
  await search.fill('roxy')
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByLabel('Clear search').click()
  const days = page.getByRole('group', { name: 'Night' }).getByRole('button')
  await days.nth(0).click()
  await expect(days.nth(0)).toHaveAttribute('aria-pressed', 'true')
  await days.nth(1).click()
  await expect(days.nth(1)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('button', { name: 'Gastown' }).click()
  await sheet.getByRole('button', { name: 'Free' }).click()
  await expect(sheet.getByText(/11 excluded with TBC cover/)).toBeVisible()
  await sheet.getByRole('button', { name: 'Show 0 venues' }).click()
  await expect(page.getByText(/11 venues excluded/)).toBeVisible()
  await page.getByText('Clear those filters').click()
  await expect(page.getByRole('article')).toHaveCount(11)
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page.getByRole('article')).toHaveCount(35)
  await nav(page, 'Saved').click()
  await expect(page.getByText('Save your shortlist')).toBeVisible()
  await nav(page, 'About').click()
  await page.getByLabel('Email address').fill('review@example.invalid')
  await page.getByRole('button', { name: 'Join waitlist' }).click()
  await expect(page.getByText(/Added to the local/)).toBeVisible()
})
test('user edits a favourite and report, admin reviews it, user flags, corrects and removes data', async ({
  page,
  browser,
  baseURL,
  browserName,
}) => {
  await login(page, 'user')
  const secure = (await page.context().cookies()).find((c) => c.name === '__Host-vt-session')
  expect(secure).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Lax' })
  await page.getByLabel('Display name').fill('Test night owl')
  await page.getByText('Save name').click()
  await expect(page.getByText('Name saved')).toBeVisible()
  await nav(page, 'Tonight').click()
  await page.getByLabel('Save Gorg-O-Mish').click()
  await expect(page.getByLabel('Unsave Gorg-O-Mish')).toBeVisible()
  await nav(page, 'Saved').click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('link', { name: 'Gorg-O-Mish' }).click()
  await page.getByRole('link', { name: /Add a report|Try a demo report/ }).click()
  await page.getByLabel(/Cover paid/).fill('0')
  await page.getByRole('button', { name: 'One more drink' }).click()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'How busy was it? 3' }).click()
  await page.getByRole('button', { name: 'Worth it? 4' }).click()
  await page.getByLabel(/One-line comment/).fill('Review fixture for moderation')
  await page.getByRole('button', { name: 'Submit report' }).click()
  await expect(page.getByRole('heading', { name: 'Pending review' })).toBeVisible()
  await page.getByRole('link', { name: 'My reports' }).click()
  await page.getByRole('link', { name: 'Edit report' }).click()
  await page.getByLabel(/One-line comment/).fill('Revised fixture for moderation')
  await page.getByRole('button', { name: 'Save and resubmit' }).click()
  await expect(page.getByRole('heading', { name: 'Pending review' })).toBeVisible()
  await page.goto('/venue/gorg-o-mish')
  await expect(page.getByText('Your report · pending')).toBeVisible()
  await expect(page.getByText('Revised fixture for moderation')).toHaveCount(0)
  await page.getByText('Claim or correct this venue').click()
  await page.getByLabel(/Message/).fill('Please double-check the weekend listing.')
  await page.getByRole('button', { name: 'Send for review' }).click()
  await expect(page.getByText('Request sent to the curator')).toBeVisible()

  const reviewer = await browser.newPage({
    baseURL,
    ignoreHTTPSErrors: browserName === 'webkit',
    viewport: { width: 390, height: 844 },
  })
  const errors: string[] = []
  reviewer.on('pageerror', (e) => errors.push(e.message))
  reviewer.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  try {
    await login(reviewer, 'admin')
    const card = reviewer.getByRole('article').filter({ hasText: 'Revised fixture for moderation' })
    await card.getByRole('button', { name: 'Approve' }).click()
    await expect(card).toHaveCount(0)
    await reviewer.getByRole('button', { name: /Claims/ }).click()
    const correction = reviewer
      .getByRole('article')
      .filter({ hasText: 'Please double-check the weekend listing.' })
    await correction.getByText('Resolve').click()
    await expect(correction).toHaveCount(0)
    await page.reload()
    const published = page.getByRole('article').filter({ hasText: 'Revised fixture for moderation' })
    await published.getByText('Report comment').click()
    await page.getByRole('button', { name: 'Send for review' }).click()
    await expect(page.getByText('Comment sent for review')).toBeVisible()
    await reviewer.reload()
    await card.getByRole('button', { name: 'Reject' }).click()
    await expect(card).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    await reviewer.close()
  }
  await page.reload()
  await expect(page.getByText('Your report · rejected')).toBeVisible()
  await nav(page, 'Account').click()
  await expect(page.getByLabel('Display name')).toHaveValue('Test night owl')
  await page.getByRole('button', { name: 'Delete report' }).click()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(page.getByText(/Your submissions/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete account' }).click()
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect(nav(page, 'Sign in')).toBeVisible()
  expect((await (await page.request.get('/api/me')).json()).user).toBeNull()
})
test('admin edits a venue and label, saves rows, copies with blanks and downloads both exports', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 })
  await login(page, 'admin')
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Admin sections' }).getByRole('button', { name })
  await tab('Venues').click()
  await page.getByLabel('Feature The Pint', { exact: true }).click()
  await expect(page.getByLabel('Unfeature The Pint')).toBeVisible()
  await page.getByRole('button', { name: 'Edit The Pint', exact: true }).click()
  const dlg = page.getByRole('dialog')
  await expect(dlg.getByLabel('Address')).toHaveValue('455 Abbott St')
  await dlg.getByLabel(/Vibes ·/).fill('Sports bar, DJs')
  await dlg.getByRole('button', { name: 'Save venue' }).click()
  await expect(dlg).toHaveCount(0)
  await tab('Tonight').click()
  const weekendNow = weekend()
  const old = addDays(weekendNow.friday, -7)
  const calendar = page.getByLabel('Choose another Friday or Saturday')
  await calendar.fill(old)
  await expect(calendar).toHaveValue(old)
  await page.getByRole('button', { name: 'Paste rows' }).click()
  const cells = [
    'the-pint',
    'TBC',
    'TBC',
    'TBC',
    'TBC',
    'TBC',
    'TBC',
    '3',
    'Editorial test only',
    'TBC',
    'https://vancouver.thepint.ca/contact/',
    '2026-12-20',
  ]
  const blank = ['the-roxy', ...Array(11).fill('TBC')]
  await dlg
    .getByLabel('Rows', { exact: true })
    .fill([importHeader, cells.join('\t'), blank.join('\t')].join('\n'))
  await dlg.getByText('Load drafts').click()
  await page.getByText('Save all').click()
  await expect(page.getByText('Saved 2 venues')).toBeVisible()
  await calendar.fill(weekendNow.friday)
  await expect(calendar).toHaveValue(weekendNow.friday)
  await page.getByText('Copy last week', { exact: true }).click()
  await expect(page.getByText(/2 rows copied/)).toBeVisible()
  await expect(page.getByLabel('The Pint Verdict', { exact: true })).toHaveValue('')
  await page.getByLabel('The Pint Verdict', { exact: true }).fill('3')
  await page
    .getByLabel('The Pint Reason', { exact: true })
    .fill('Editorial test for this isolated database')
  await page
    .getByLabel('The Pint Source URL', { exact: true })
    .fill('https://vancouver.thepint.ca/contact/')
  await page.getByText('Save all').click()
  await expect(page.getByText('Saved 1 venue', { exact: true })).toBeVisible()
  await tab('TBC').click()
  await page.getByRole('button', { name: /The Pint/ }).click()
  await expect(page.getByLabel('The Pint Verdict', { exact: true })).toHaveValue('3')
  await tab('Export').click()
  for (const type of ['csv', 'json']) {
    const result = page.waitForEvent('download')
    await page.getByRole('link', { name: type.toUpperCase() }).click()
    const file = await result
    expect(file.suggestedFilename()).toContain('.' + type)
    expect(await file.failure()).toBeNull()
    await file.delete()
  }
  await nav(page, 'Tonight').click()
  await expect(
    page.getByRole('article').filter({ hasText: 'The Pint' }).getByText('Featured'),
  ).toBeVisible()
  await nav(page, 'Account').click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(nav(page, 'Sign in')).toBeVisible()
})
test('PWA first-visit offline snapshot, no account caches, deep links and recovery', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Service worker inspection runs in Chromium')
  await page.goto('/')
  await expect(page.getByRole('article')).toHaveCount(35)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller != null)
  const cached = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (k) =>
        (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname),
      ),
    ),
  )
  expect(cached.flat().filter((p) => p.startsWith('/api/'))).toEqual(['/api/guide'])
  await context.setOffline(true)
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByText(/Offline · Saved/)).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(35)
    await page.getByRole('link', { name: 'Gorg-O-Mish' }).click()
    await expect(page.getByText('Reconnect to add a report.')).toBeVisible()
    await expect(page.getByText('Go for the long sets and stay for the sunrise.')).toHaveCount(0)
  } finally {
    await context.setOffline(false)
  }
  await expect(page.getByText(/Offline · Saved/)).toHaveCount(0)
})

test('an expired shared link keeps its original date and hides all nightly facts', async ({ page }) => {
  await page.goto('/venue/gorg-o-mish?date=2025-12-26')
  await expect(page.getByText('Fri, Dec 26', { exact: true })).toBeVisible()
  await expect(page.getByText('Night ended · Details expired')).toBeVisible()
  await expect(page.getByText('Go for the long sets and stay for the sunrise.')).toHaveCount(0)
  await page.getByRole('link', { name: 'View the current lineup' }).click()
  await expect(page.getByRole('article')).toHaveCount(35)
})

test('bookmark from guest mode returns to the guide and saves the requested venue exactly once', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('searchbox').fill('The Roxy')
  await page.getByRole('button', { name: 'Save The Roxy', exact: true }).click()
  await expect(page.getByText('Sign in to save The Roxy to your shortlist.')).toBeVisible()
  await page.getByRole('button', { name: 'Continue as demo user' }).click()
  await expect(page.getByRole('alert')).toHaveText(/19/)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Continue as demo user' }).click()
  await expect(page.getByRole('button', { name: 'Unsave The Roxy', exact: true })).toBeVisible()
  await expect(page.getByRole('searchbox')).toHaveValue('The Roxy')
  await nav(page, 'Saved').click()
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Unsave The Roxy', exact: true }).click()
  await expect(page.getByText('No saved venues yet')).toBeVisible()
})

test('separate menus stay directly accessible and regular prices never become tonight’s cover', async ({
  page,
}) => {
  await page.goto('/venue/alibi-room')
  await expect(page.getByRole('link', { name: 'Beer menu' })).toHaveAttribute(
    'href',
    'https://alibi.ca/beer-menu/',
  )
  await expect(page.getByRole('link', { name: 'View drink menu' })).toHaveAttribute(
    'href',
    'https://alibi.ca/food-cocktail-menu/',
  )
  await expect(page.getByText('$16–$19', { exact: true })).toBeVisible()
  await expect(
    page.locator('.feature-panel .metrics > div').filter({ hasText: 'Cover' }).locator('strong'),
  ).toHaveText('TBC')
})
