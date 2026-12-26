import { test, expect } from '@playwright/test'

test('map, simulation, editor and JSON round trip', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const label = (name) =>
    page.locator('svg.overlay text').filter({ hasText: name })
  const land = async (name) => {
    const box = await label(name).boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await page.goto('/')
  await click('Try demo')
  await expect(label('Garage')).toBeVisible()
  await click('Simulate')
  await land('Garage')
  await expect(page.locator('.sim')).toContainText('RAVEN')
  await land('Firehouse')
  await expect(page.locator('.sim')).toContainText('Cedar Door activated')
  await click('Stop')
  await click('Draw zone')
  for (const [x, y] of [
    [340, 200],
    [480, 220],
    [410, 360],
  ])
    await page.mouse.click(x, y)
  await click('Finish')
  await page.getByLabel('Name', { exact: true }).fill('New checkpoint')
  await click('Save changes')
  await click('Connect')
  await label('New checkpoint').click()
  await label('Garage').click()
  await page
    .getByRole('combobox', { name: 'Action', exact: true })
    .selectOption('message')
  await page.getByLabel('Message', { exact: true }).fill('Hello')
  await click('Save changes')
  await click('Logic')
  await expect(page.locator('.react-flow__node')).toHaveCount(4)
  await expect(page.locator('.react-flow__edge')).toHaveCount(3)
  const download = page.waitForEvent('download')
  await click('Export JSON')
  const file = await (await download).path()
  await page.reload()
  await expect(label('New checkpoint')).toBeVisible()
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.locator('svg.overlay polygon')).toHaveCount(0)
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(label('New checkpoint')).toBeVisible()
  await expect(page.locator('.groups')).toContainText('Show message')
  expect(errors).toEqual([])
})

test('phone layout can simulate a move', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByText('Try demo').click()
  await page.getByTitle('Simulate').click()
  const pt = await page
    .locator('svg.overlay text')
    .filter({ hasText: 'Garage' })
    .boundingBox()
  await page.mouse.click(pt.x + 12, pt.y + 4)
  await expect(page.locator('.sim')).toContainText('RAVEN')
})

test('new visitors, saved draft, tutorial and contact', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.welcome')).toBeVisible()
  await expect(page.locator('svg.overlay polygon')).toHaveCount(0)
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByLabel('Project name').fill('My test')
  await page.getByText('Start blank project').click()
  await expect(page.locator('.title')).toHaveText('My test')
  await page.getByText('Draw first zone').click()
  await expect(page.getByText(/Click corners/)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('.intro-links').getByText('Tutorial').click()
  await expect(
    page.getByRole('heading', { name: 'Build your first route' }),
  ).toBeVisible()
  await page.locator('nav').getByText('Contact').click()
  await expect(page.getByText('Charles Thomas')).toBeVisible()
  await expect(page.getByText('chatgeofence@gmail.com')).toHaveAttribute(
    'href',
    'mailto:chatgeofence@gmail.com',
  )
  await page.getByText('Studio', { exact: true }).click()
  await page.reload()
  await expect(page.locator('.title')).toHaveText('My test')
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click()
  await expect(page.getByLabel('Username')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toHaveCount(0)
})

test('a new project is explicit and cancel keeps the old work', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/')
  await page.getByText('Try demo', { exact: true }).click()
  await page.getByTitle('Project layers').click()
  await page.getByText('New project', { exact: true }).click()
  await page.getByLabel('Project name').fill('Fresh draft')
  page.once('dialog', (d) => d.dismiss())
  await page.getByText('Start blank project').click()
  await page.getByTitle('Close dialog').click()
  await expect(page.locator('.overlay polygon')).toHaveCount(3)
  await page.getByTitle('Project layers').click()
  await page.getByText('New project', { exact: true }).click()
  await page.getByLabel('Project name').fill('Fresh draft')
  page.once('dialog', (d) => d.accept())
  await page.getByText('Start blank project').click()
  await expect(page.locator('.overlay polygon')).toHaveCount(0)
  await expect(page.getByText('Draw first zone')).toBeVisible()
  await page.reload()
  await expect(page.locator('.title')).toHaveText('Fresh draft')
})
test('bad invitation does not start location or load another project', async ({
  page,
}) => {
  await page.goto('/#play/bad')
  await expect(page.getByText('This invitation link is invalid.')).toBeVisible()
  await expect(page.locator('.app')).toHaveCount(0)
  await expect(page.getByText('Start location')).toHaveCount(0)
})
