import { test, expect } from '@playwright/test'

test('design a delivery table and check it in on a phone', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto('/#studio')
  await button('Try demo').click()
  await button('Garage').click()
  const editor = page.locator('.checklist-design')
  await editor.locator('summary').click()
  await button('Create checklist').click()
  await editor.getByLabel('List title').fill('Morning delivery')
  await button('Add row').click()
  await editor.getByLabel('Item 1').fill('Driver arrival')
  await editor
    .getByLabel('Check-in for row 1')
    .selectOption({ label: 'On entry · Courier' })
  await button('Add row').click()
  await editor.getByLabel('Item 2').fill('Oat milk')
  await editor.getByLabel('Qty').last().fill('3')
  await button('Save changes').click()
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByTitle('Simulate').click()
  const table = page.locator('.zone-table')
  await expect(table).toHaveCount(0)
  const pt = await page
    .locator('svg.overlay text')
    .filter({ hasText: 'Garage' })
    .boundingBox()
  await page.mouse.click(pt.x + 12, pt.y + 4)
  await expect(table).toContainText('Morning delivery')
  await expect(table.getByLabel('Driver arrival')).toBeChecked()
  await expect(table.getByLabel('Oat milk')).not.toBeChecked()
  await table.getByLabel('Oat milk').check()
  await table.getByLabel('Driver arrival').uncheck()
  await table.getByRole('button', { name: 'Add item' }).click()
  await table.getByLabel('Item', { exact: true }).fill('Napkins')
  await table.getByLabel('Already checked in').check()
  await table.getByRole('button', { name: 'Save item' }).click()
  await expect(table.getByLabel('Napkins')).toBeChecked()
  await expect(table).toContainText('2/3')
  await expect(table.getByLabel('Driver arrival')).not.toBeChecked()
  expect(
    await table.evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBeTruthy()
  expect(errors).toEqual([])
})

test('live Player needs active location and a confirmed matching zone before showing a list', async ({
  page,
  context,
}) => {
  const role = '6576c5ba-bb3a-4796-a77e-65a9b489b98c'
  const zone = {
    id: 'store',
    active: true,
    color: '#008477',
    name: 'Central',
    points: [
      [-97.741, 30.269],
      [-97.739, 30.269],
      [-97.739, 30.271],
      [-97.741, 30.271],
    ],
  }
  const row = {
    id: 'box',
    quantity: 3,
    label: 'Coffee beans',
    checked: false,
    version: 0,
  }
  const list = { zone: zone.id, title: 'Deliveries', rows: [row] }
  let inside = false
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({
    latitude: 30.27,
    longitude: -97.74,
    accuracy: 9,
  })
  await page.route('**/rest/v1/rpc/walk_step', (route) => {
    const data = route.request().postDataJSON()
    inside = data.inside_ids?.includes('store') || false
    return route.fulfill({
      json: {
        name: 'Transfers',
        participant: 'Driver',
        revision: row.version,
        zones: [zone],
        activity: [],
        peers: [],
        items: [],
        checklists: inside ? [list] : [],
        expires: '2035-01-01T00:00:00Z',
      },
    })
  })
  await page.route('**/rest/v1/rpc/walk_checklist', (route) => {
    expect(inside).toBe(true)
    const { action, place, ticket } = route.request().postDataJSON()
    expect([place, ticket, action.version]).toEqual([zone.id, role, 0])
    row.checked = action.checked
    row.version++
    return route.fulfill({ json: list })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#play/' + role)
  const panel = page.locator('.zone-table')
  await expect(page.getByText('Start location', { exact: true })).toBeVisible()
  await expect(panel).toHaveCount(0)
  await page.getByText('Start location', { exact: true }).click()
  await expect(panel).toBeVisible()
  await panel.getByLabel('Coffee beans').click()
  await expect(panel.getByLabel('Coffee beans')).toBeChecked()
  await expect(panel).toContainText('1/1')
  await context.setGeolocation({
    latitude: 30.28,
    longitude: -97.74,
    accuracy: 9,
  })
  await expect(panel).toHaveCount(0)
  await context.setGeolocation({
    latitude: 30.27,
    longitude: -97.74,
    accuracy: 9,
  })
  await expect(panel.getByLabel('Coffee beans')).toBeChecked()
  await page.getByText('Stop location', { exact: true }).click()
  await expect(panel).toHaveCount(0)
})
