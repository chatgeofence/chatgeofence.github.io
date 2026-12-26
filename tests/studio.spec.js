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
  await expect(page.locator('svg.overlay polygon')).toHaveCount(3)
  page.once('dialog', (d) => d.accept())
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(label('New checkpoint')).toBeVisible()
  await expect(page.locator('.groups')).toContainText('Show message')
  expect(errors).toEqual([])
})

test('phone layout can simulate a move', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByTitle('Simulate').click()
  const pt = await page
    .locator('svg.overlay text')
    .filter({ hasText: 'Garage' })
    .boundingBox()
  await page.mouse.click(pt.x + 12, pt.y + 4)
  await expect(page.locator('.sim')).toContainText('RAVEN')
})
