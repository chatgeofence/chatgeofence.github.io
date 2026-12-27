import { test, expect } from '@playwright/test'

test('home tour, template topic and Studio use independent routes', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'interactive',
  )
  await page.getByLabel('Next stop').click()
  await expect(page.locator('.town-caption')).toContainText('Stop 2 of 3')
  await page.locator('.pin-2').click()
  await expect(page.locator('.town-caption')).toContainText('75 points')
  await page.getByRole('link', { name: 'Asset Tracking', exact: true }).click()
  await expect(page.locator('.template-card')).toHaveCount(5)
  await expect(
    page.locator('.template-topics [aria-pressed=true]'),
  ).toContainText('Asset Tracking')
  await page.goBack()
  await page.getByRole('link', { name: 'Try the Studio' }).click()
  await expect(page.getByText('Draw first zone')).toBeVisible()
  await expect(page.locator('.mapbase canvas')).toBeVisible()
  expect(errors).toEqual([])
})

test('phone preview works without WebGL and requests require consent', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : orig.call(this, type, ...args)
    }
  })
  const received = []
  await page.route('**/rest/v1/rpc/submit_interest', (route) => {
    received.push(route.request().postDataJSON())
    return route.fulfill({ status: 204 })
  })
  await page.goto('/')
  await page.getByLabel('Next stop').click()
  await expect(page.locator('.town-caption')).toContainText('Stop 2')
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  for (const [link, kind] of [
    ['Join early access', 'pilot'],
    ['Send feedback', 'feedback'],
  ]) {
    await page.getByRole('link', { name: link }).click()
    const form = page.getByRole('dialog')
    await form.getByLabel('Email address').fill('test@example.org')
    await form.locator('textarea').fill('Trial route')
    const submit = form.getByRole('button', {
      name: kind === 'pilot' ? 'Join the list' : 'Send feedback',
    })
    const before = received.length
    await submit.click()
    expect(received.length).toBe(before)
    await form.getByRole('checkbox').check()
    await submit.click()
    await form.getByRole('button', { name: 'Done' }).click()
    expect(received.at(-1)).toEqual({
      kind,
      email: 'test@example.org',
      message: 'Trial route',
      consent: true,
    })
  }
})

const mockCreator = async (page, passes = 2) => {
  const t = Date.now()
  const expires_at = Math.floor(t / 1000) + 3600
  const user = {
    id: '11223344-1234-4321-affe-123456789abc',
    email: 'trailmaker@studio.invalid',
    role: 'authenticated',
    aud: 'authenticated',
  }
  const session = {
    expires_at,
    user,
    access_token: 'test-only',
    refresh_token: 'mock',
    token_type: 'bearer',
  }
  await page.addInitScript(
    (s) =>
      localStorage.setItem(
        'sb-mgnvxjdrnpyyideuekhm-auth-token',
        JSON.stringify(s),
      ),
    session,
  )
  const snapshot = {
    id: 'a',
    title: 'Austin · Cipher trail',
    created_at: new Date(t).toISOString(),
  }
  const state = {
    passes: Array.from({ length: passes }, (_, i) => ({
      id: String(i),
      source: 'pilot',
    })),
    history: [],
    publications: [],
  }
  await page.route('https://*.supabase.co/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/rest/v1/projects') return route.fulfill({ json: [snapshot] })
    if (path.endsWith('/creator_dashboard'))
      return route.fulfill({ json: state })
    if (path.endsWith('/redeem_pass')) {
      const args = route.request().postDataJSON()
      expect(args.pass_id).toBe(state.passes.shift().id)
      if (args.extend_id) {
        expect(args.extend_id).toBe('b')
        state.publications[0].expires = new Date(
          t + 60 * 86400000,
        ).toISOString()
      } else {
        expect(args.copy_id).toBe('a')
        state.publications = [
          {
            name: snapshot.title,
            id: 'b',
            run: 'r',
            status: args.start_time ? 'Scheduled' : 'Live',
            starts: args.start_time || new Date(t).toISOString(),
            expires: new Date(t + 30 * 86400000).toISOString(),
            roles: [
              { name: 'Scout', invite: '12345678-4321-4321-a567-123456789012' },
            ],
          },
        ]
      }
      state.history.push({
        issued: snapshot.created_at,
        used: snapshot.created_at,
        title: snapshot.title,
      })
      return route.fulfill({ json: 'b' })
    }
    if (path.endsWith('/walk_end')) {
      expect(route.request().postDataJSON().run_id).toBe('r')
      state.publications[0].status = 'Ended'
      state.publications[0].roles = []
      return route.fulfill({ status: 204 })
    }
    return route.abort()
  })
}

test('creator schedules a copy, extends once and can revoke private QR links', async ({
  page,
}) => {
  await mockCreator(page)
  await page.goto('/#dashboard')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('Publish')
  await page
    .getByRole('combobox', { name: 'Start', exact: true })
    .selectOption('later')
  const local = new Date(Date.now() + 86400000)
  await page
    .locator('input[type=datetime-local]')
    .fill(
      new Date(local - local.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    )
  await click('Publish for 30 days')
  await expect(page.locator('.pub-status')).toHaveText('Scheduled')
  await expect(page.locator('.invite a')).toHaveAttribute(
    'href',
    /#play\/12345678-/,
  )
  await click('Extend')
  await click('Extend for 30 days')
  await expect(page.getByRole('status')).toContainText('Extended')
  page.once('dialog', (d) => d.accept())
  await click('End publication')
  await expect(page.locator('.pub-status')).toHaveText('Ended')
  await expect(page.locator('.invite')).toHaveCount(0)
  await page.locator('.dashboard nav button').last().click()
  await expect(page.locator('.dashboard .copy')).toHaveCount(2)
})
test('phone users without passes can request access without starting an order', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mockCreator(page, 0)
  await page.goto('/#dashboard')
  await page.getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(page.getByText('Publishing is in early access')).toBeVisible()
  await page.getByRole('button', { name: 'Join early access' }).click()
  await expect(page.getByLabel('Email address')).toHaveValue('')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'My projects' })).toBeVisible()
  expect(
    await page
      .locator('.dashboard')
      .evaluate((x) => x.scrollWidth <= x.clientWidth),
  ).toBe(true)
})
test('existing username accounts keep signing in with their original alias', async ({
  page,
}) => {
  let body
  await page.route('https://*.supabase.co/**', (route) => {
    body = route.request().postDataJSON()
    return route.fulfill({
      status: 400,
      json: {
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
        error_code: 'invalid_credentials',
      },
    })
  })
  await page.goto('/#signin')
  const f = page.getByRole('dialog')
  await f.getByLabel('Username').fill('AustinPilot')
  await f.getByLabel('Password').fill('invalid-local-test')
  await f.getByRole('button', { name: 'Sign in' }).click()
  await expect(f.getByRole('alert')).toBeVisible()
  expect(body.email).toBe('austinpilot@studio.invalid')
})
