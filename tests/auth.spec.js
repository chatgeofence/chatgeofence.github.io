import { test, expect } from '@playwright/test'

const email = 'visitor@example.org'
const password = 'temporary-test-password'
const testUser = {
  id: '11111111-2222-4444-a555-123456789012',
  email,
  aud: 'authenticated',
  role: 'authenticated',
  identities: [],
}
const session = {
  access_token: 'mock-only',
  refresh_token: 'mock-refresh',
  expires_in: 3600,
  token_type: 'bearer',
  user: testUser,
}
const auth = (page) => page.getByRole('dialog')
const click = (page, name) =>
  auth(page).getByRole('button', { name, exact: true }).click()
const field = (page, name) => auth(page).getByLabel(name, { exact: true })

async function simulateMail(page) {
  const calls = []
  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    const path = url.pathname
    if (path === '/rest/v1/projects') return route.fulfill({ json: [] })
    if (path === '/rest/v1/rpc/creator_dashboard')
      return route.fulfill({
        json: { passes: [], publications: [], history: [] },
      })
    if (!path.startsWith('/auth/v1/')) return route.abort()
    const method = path.split('/').at(-1),
      body = req.postDataJSON() || {}
    calls.push({
      method,
      body,
      redirect: url.searchParams.get('redirect_to'),
      grant: url.searchParams.get('grant_type'),
    })
    const error = (code) =>
      route.fulfill({ status: 400, json: { error_code: code, msg: code } })
    if (method === 'signup') return route.fulfill({ json: testUser })
    if (method === 'recover' || method === 'resend')
      return route.fulfill({ json: {} })
    if (
      method === 'token' &&
      url.searchParams.get('grant_type') === 'password' &&
      body.email === 'pending@example.org'
    )
      return error('email_not_confirmed')
    if (method === 'token')
      return body.auth_code === 'expired'
        ? error('flow_state_expired')
        : route.fulfill({ json: session })
    if (method === 'verify')
      return body.token === '12345678'
        ? route.fulfill({ json: session })
        : error('otp_expired')
    if (method === 'user') return route.fulfill({ json: testUser })
    return route.abort()
  })
  return calls
}
async function signup(page) {
  await page.goto('/#signup')
  await field(page, 'Email address').fill('Visitor@EXAMPLE.org')
  await field(page, 'Password').fill(password)
  await field(page, 'Repeat password').fill(password)
  await click(page, 'Create account')
  await expect(field(page, 'Verification code')).toBeVisible()
}
async function reset(page) {
  await page.goto('/#signin')
  await click(page, 'Forgot password?')
  await field(page, 'Email address').fill(email)
  await click(page, 'Reset password')
  await expect(field(page, 'Verification code')).toBeVisible()
}

test('existing username opens its own dashboard', async ({ page }) => {
  const calls = await simulateMail(page)
  await page.goto('/#signin')
  await auth(page).getByLabel('Username').fill('Pilot')
  await field(page, 'Password').fill(password)
  await click(page, 'Sign in')
  await expect(page.getByRole('dialog', { name: 'My projects' })).toBeVisible()
  expect(calls[0].body.email).toBe('pilot@studio.invalid')
  await expect(page).toHaveURL(/#dashboard$/)
})

test.describe('verified email', () => {
  test.skip(
    process.env.VITE_EMAIL_AUTH === 'false',
    'Requires the email signup build',
  )
  test('a phone can confirm a new account after an expired or mistyped code', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 760 })
    const calls = await simulateMail(page)
    await signup(page)
    expect(calls[0]).toMatchObject({
      method: 'signup',
      redirect: 'https://geofence.chat/',
      body: { email, password, code_challenge_method: 's256' },
    })
    await expect(
      auth(page).getByRole('button', { name: /Resend in/ }),
    ).toBeDisabled()
    await field(page, 'Verification code').fill('00000000')
    await click(page, 'Confirm email')
    await expect(auth(page).getByRole('alert')).toContainText('expired')
    await field(page, 'Verification code').fill('1234 5678')
    await click(page, 'Confirm email')
    await expect(
      page.getByRole('dialog', { name: 'My projects' }),
    ).toBeVisible()
    expect(calls.at(-1).body).toMatchObject({
      type: 'signup',
      email,
      token: '12345678',
    })
    expect(page.url()).not.toContain('12345678')
  })
  test('sign in can resend confirmation without creating a second account', async ({
    page,
  }) => {
    const calls = await simulateMail(page)
    await page.goto('/#signin')
    await field(page, 'Username or email').fill('pending@example.org')
    await field(page, 'Password').fill(password)
    await click(page, 'Sign in')
    await click(page, 'Resend email')
    await expect(auth(page).getByRole('status')).toContainText('latest code')
    expect(calls.map((x) => x.method)).toEqual(['token', 'resend'])
    expect(calls[1].body).toMatchObject({
      type: 'signup',
      email: 'pending@example.org',
    })
    await expect(
      auth(page).getByRole('button', { name: /Resend in/ }),
    ).toBeDisabled()
  })
  test('forgot password checks recovery proof and requires matching passwords', async ({
    page,
  }) => {
    const calls = await simulateMail(page)
    await reset(page)
    expect(calls[0]).toMatchObject({
      method: 'recover',
      redirect: 'https://geofence.chat/',
      body: { email },
    })
    await field(page, 'Verification code').fill('12345678')
    await click(page, 'Continue')
    await field(page, 'New password').fill(password)
    await field(page, 'Repeat password').fill(password + 'x')
    await click(page, 'Set a new password')
    await expect(auth(page).getByRole('alert')).toContainText('do not match')
    expect(calls.at(-1).body).toMatchObject({
      email,
      token: '12345678',
      type: 'recovery',
    })
    await field(page, 'Repeat password').fill(password)
    await click(page, 'Set a new password')
    await expect(
      page.getByRole('dialog', { name: 'My projects' }),
    ).toBeVisible()
    expect(calls.at(-1)).toMatchObject({ method: 'user', body: { password } })
    expect(calls.at(-1).body).not.toHaveProperty('current_password')
  })
  for (const purpose of ['signup', 'recovery']) {
    test(
      purpose +
        ' email links exchange the one-time code, remove it from the URL and open the intended form',
      async ({ page }) => {
        const calls = await simulateMail(page)
        if (purpose === 'signup') await signup(page)
        else await reset(page)
        await page.goto('/?code=one-time-auth-code')
        await expect(
          page.getByRole('dialog', {
            name: purpose === 'signup' ? 'My projects' : 'Set a new password',
          }),
        ).toBeVisible()
        expect(page.url()).not.toContain('one-time-auth-code')
        expect(calls.find((c) => c.grant === 'pkce')?.body.auth_code).toBe(
          'one-time-auth-code',
        )
      },
    )
  }
  test('an expired link is scrubbed and the visitor can retry', async ({
    page,
  }) => {
    await simulateMail(page)
    await reset(page)
    await page.goto('/?code=expired')
    await expect(auth(page).getByRole('alert')).toContainText('expired')
    await expect(page).toHaveURL(/#auth-error$/)
    await click(page, 'Forgot password?')
    await expect(field(page, 'Email address')).toBeVisible()
  })
  test('expired links in the URL fragment show a clean retry page', async ({
    page,
  }) => {
    const calls = await simulateMail(page)
    await page.goto(
      '/#error=access_denied&error_code=otp_expired&error_description=expired',
    )
    await expect(auth(page).getByRole('alert')).toContainText('expired')
    await expect(page).toHaveURL(/\/#auth-error$/)
    expect(calls).toHaveLength(0)
  })
  test('reserved username aliases cannot request an email reset', async ({
    page,
  }) => {
    const calls = await simulateMail(page)
    await page.goto('/#signin')
    await click(page, 'Forgot password?')
    await field(page, 'Email address').fill('legacy@studio.invalid')
    await click(page, 'Reset password')
    await expect(auth(page).getByRole('alert')).toContainText('working email')
    expect(calls).toHaveLength(0)
  })
})
