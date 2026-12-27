import { test, expect } from '@playwright/test'
import { templates } from '../studio/templates.js'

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
  await page.goto('/#studio')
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
  await page.goto('/#studio')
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
  await page.goto('/#studio')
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
  await expect(
    page.getByLabel(
      process.env.VITE_EMAIL_AUTH !== 'false' ? 'Email address' : 'Username',
    ),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toHaveCount(0)
})

test('a new project is explicit and cancel keeps the old work', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 })
  await page.goto('/#studio')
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

const draft = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('geofence.studio.v1')))
const button = (page, name) => page.getByRole('button', { name, exact: true })

test('address search is explicit, preview is reversible and a preset needs no drawing', async ({
  page,
}) => {
  let requests = 0
  await page.route('**/functions/v1/zone-address', (route) => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
        },
      })
    requests++
    const query = route.request().postDataJSON().address
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        source: 'census',
        matches:
          query === 'unknown'
            ? []
            : [
                {
                  label: 'Austin City Hall',
                  at: [-97.74666, 30.26496],
                  approximate: true,
                },
                {
                  label: 'West Avenue',
                  at: [-97.75, 30.27],
                  approximate: true,
                },
              ],
      },
    })
  })
  await page.goto('/#studio')
  await button(page, 'add by address').click()
  const search = page.getByLabel('Street address or place')
  await search.fill('unknown')
  expect(requests).toBe(0)
  await search.press('Enter')
  await expect(page.getByRole('alert')).toContainText('No matching')
  await search.fill('301 W 2nd Street, Austin, TX')
  await button(page, 'Search').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Choose a match').selectOption('1')
  await dialog.getByLabel('Shape').selectOption('wide')
  await dialog.getByLabel('Size').selectOption('500')
  await dialog.getByLabel('Zone name').fill('Checkpoint')
  await dialog.getByTitle('Zoom in').click()
  await dialog.getByTitle('Fit all locations').click()
  await dialog.locator('.mapbase canvas').click({ position: { x: 113, y: 76 } })
  await button(page, 'Reset center').click()
  expect((await draft(page)).zones).toHaveLength(0)
  await expect(dialog.locator('polygon')).toHaveCount(1)
  await button(page, 'Add geofence').click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.groups')).toContainText('Checkpoint')
  const z = (await draft(page)).zones[0]
  expect(z.points).toHaveLength(4)
  expect((z.points[0][0] + z.points[2][0]) / 2).toBeCloseTo(-97.75, 6)
  expect((z.points[0][1] + z.points[2][1]) / 2).toBeCloseTo(30.27, 6)
  expect(JSON.stringify(z)).not.toContain('West Avenue')
  await page.getByTitle('Undo').first().click()
  await expect(page.locator('.welcome')).toBeVisible()
  await page.getByTitle('Redo').first().click()
  await page.reload()
  await expect(page.locator('.groups')).toContainText('Checkpoint')
  expect(requests).toBe(2)
})

test('moving by address preserves the outline, variables and connections', async ({
  page,
}) => {
  await page.goto('/#studio')
  await button(page, 'Try demo').click()
  await page.locator('.groups .entity').first().click()
  const original = await draft(page)
  await button(page, 'Move by address').click()
  const lookup = page.getByLabel('Street address or place')
  await lookup.fill('33.2, -96.2')
  await lookup.press('Enter')
  await expect(
    page.getByRole('combobox', { name: 'Shape', exact: true }),
  ).toHaveValue('keep')
  await page.keyboard.press('Escape')
  await expect(page.locator('.inspector')).toBeVisible()
  expect(await draft(page)).toEqual(original)
  await button(page, 'Move by address').click()
  await lookup.fill('33.2, -96.2')
  await lookup.press('Enter')
  await button(page, 'Save and move').click()
  const changed = await draft(page)
  expect(changed.zones[0].points).toHaveLength(original.zones[0].points.length)
  expect(changed.zones[0].points[0][0]).toBeCloseTo(-96.2, 2)
  changed.zones[0].points = original.zones[0].points
  expect(changed).toEqual(original)
})
test('phone users can center the map or add a circle locally from coordinates', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 750 })
  let searches = 0
  page.on('request', (r) => {
    if (r.url().includes('zone-address') || r.url().includes('photon.komoot'))
      searches++
  })
  await page.goto('/#studio')
  for (const action of ['Center map only', 'Add geofence']) {
    await button(page, 'Address').click()
    const field = page.getByLabel('Street address or place')
    await field.fill('30.26496, -97.74666')
    await field.press('Enter')
    await button(page, action).click()
    await expect(page.locator('dialog')).toHaveCount(0)
    expect((await draft(page)).zones).toHaveLength(
      action === 'Center map only' ? 0 : 1,
    )
  }
  expect((await draft(page)).zones[0].points).toHaveLength(32)
  expect(searches).toBe(0)
})

test('items stay in the zone editor and respect personal prerequisites in simulation', async ({
  page,
}) => {
  await page.goto('/#studio')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('Try demo')
  await click('Firehouse')
  await click('Items & notes')
  const dialog = page.locator('dialog')
  await dialog.getByLabel('Quick note').fill('Under the stair')
  await dialog.getByText('Visibility, visits & points').click()
  await dialog.getByLabel('Visible to').selectOption('selected')
  await click('Add item')
  await expect(dialog.getByRole('alert')).toContainText(
    'at least one participant',
  )
  await dialog.getByLabel('Courier').check()
  await dialog.getByLabel('Garage').check()
  await dialog.getByLabel('Points per participant').fill('12')
  await click('Add item')
  await expect(dialog.locator('.zone-item')).toContainText('Courier')
  await page.getByTitle('Edit item').click()
  await dialog.getByLabel('Quick note').fill('Under the stairs')
  await click('Save item')
  await expect(dialog.locator('.zone-item')).toContainText('Under the stairs')
  await page.keyboard.press('Escape')
  await click('Save changes')
  await page.reload()
  await click('Simulate')
  const land = async (name) => {
    const box = await page
      .locator('svg.overlay text')
      .filter({ hasText: name })
      .boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  const sim = page.locator('.sim')
  await land('Firehouse')
  await expect(sim).not.toContainText('Under the stairs')
  await land('Garage')
  await land('Firehouse')
  await expect(sim).toContainText('Under the stairs')
  await expect(sim).toContainText('12 points earned')
  await sim.getByLabel('Test participant').selectOption({ label: 'Agent' })
  await expect(sim).not.toContainText('Under the stairs')
  await expect(sim).not.toContainText('points earned')
})

test('scheduled player visibility applies to maps, connectors and sidebar entries', async ({
  page,
}) => {
  await page.goto('/#studio')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('Try demo')
  await click('Garage')
  const form = page.locator('.inspector')
  await form.getByText('Visibility & schedule').click()
  await form.getByLabel('Visible to').selectOption('selected')
  await form.getByLabel('Courier').check()
  await form.getByLabel('Require a condition').check()
  await form
    .getByRole('combobox', { name: 'Check', exact: true })
    .selectOption('team')
  await form.getByLabel('Compare with').fill('Red')
  await form.getByLabel('Set a schedule').check()
  await form
    .getByRole('combobox', { name: 'Repeat', exact: true })
    .selectOption('weekly')
  await form.getByLabel('Time zone').selectOption('UTC')
  await form.getByLabel('First possible start').fill('')
  await form.getByLabel('Show at').fill('21:00')
  await form.getByLabel('Hide at').fill('02:00')
  await click('Save changes')
  await page.reload()
  await click('Simulate')
  const sim = page.locator('.sim')
  await sim.getByText('Preview time').click()
  const preview = async (iso) => {
    const value = await page.evaluate((iso) => {
      const date = new Date(iso)
      return new Date(+date - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    }, iso)
    await sim.getByLabel('Preview date and time').fill(value)
  }
  await preview('2026-12-26T01:15:00Z')
  await expect(page.locator('svg.overlay')).toContainText('Garage')
  await expect(page.locator('svg.overlay .line')).toHaveCount(2)
  await sim.getByLabel('Test participant').selectOption({ label: 'Agent' })
  await expect(page.locator('svg.overlay')).not.toContainText('Garage')
  await expect(page.locator('.groups')).not.toContainText('Garage')
  await expect(page.locator('svg.overlay .line')).toHaveCount(1)
  await sim.getByLabel('Test participant').selectOption({ label: 'Courier' })
  await preview('2026-12-26T02:00:00Z')
  await expect(page.locator('svg.overlay')).not.toContainText('Garage')
  await click('Stop')
  await expect(page.locator('.groups')).toContainText('Garage')
})

test('a project keeps its style and logo through edits, undo, reload and export', async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await page.goto('/#studio')
  await click('Try demo')
  await page.locator('.title').click()
  await click('Project style')
  const dialog = page.getByRole('dialog', { name: 'Project style' })
  const logo = dialog.locator('input[type=file]')
  const png = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 180
      canvas.height = 90
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 180, 90)
      return canvas.toDataURL().split(',')[1]
    }),
    'base64',
  )
  const choose = (buffer) =>
    logo.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer })
  await choose(Buffer.alloc(500001))
  await expect(dialog.getByRole('alert')).toContainText('500 KB')
  await choose(Buffer.from('not an image'))
  await expect(dialog.getByRole('alert')).toContainText('could not be read')
  await choose(Buffer.concat([png, Buffer.alloc(500000 - png.length)]))
  await expect(dialog.locator('.game-heading img')).toBeVisible()
  expect(
    await dialog.locator('img').evaluate(async (img) => {
      await img.decode()
      const c = document.createElement('canvas')
      c.width = c.height = 256
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      return [
        img.naturalWidth,
        img.naturalHeight,
        ctx.getImageData(128, 5, 1, 1).data[3],
        ctx.getImageData(128, 128, 1, 1).data[3],
      ]
    }),
  ).toEqual([256, 256, 0, 255])
  await dialog.getByLabel('Game title').fill('The Lost Compass')
  await dialog.getByLabel('Title font').selectOption('fredoka')
  await dialog.getByLabel('Title size').fill('36')
  await dialog.getByLabel('Banner', { exact: true }).fill('#14283f')
  await expect(
    dialog.getByRole('button', { name: 'Save style' }),
  ).toBeDisabled()
  await click('Fix contrast')
  await dialog.getByLabel('Buttons', { exact: true }).fill('#ffbb3c')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(
    await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth),
  ).toBeTruthy()
  await click('Save style')
  await page.setViewportSize({ width: 1370, height: 830 })
  await expect(page.locator('.project-logo')).toBeVisible()
  await click('Undo')
  await expect(page.locator('.project-logo')).toHaveCount(0)
  await click('Redo')
  await page.reload()
  await click('Simulate')
  await expect(page.locator('.sim .game-heading')).toContainText(
    'The Lost Compass',
  )
  await click('Stop')
  const pending = page.waitForEvent('download')
  await click('Export JSON')
  const saved = await (await pending).path()
  await page.locator('.title').click()
  await click('Project style')
  await click('Reset style')
  await click('Save style')
  await expect(page.locator('.project-logo')).toHaveCount(0)
  page.once('dialog', (d) => d.accept())
  await page.locator('.project input[type=file]').setInputFiles(saved)
  await expect(page.locator('.project-logo')).toBeVisible()
  await page.locator('.title').click()
  await click('Project style')
  await expect(dialog.getByLabel('Game title')).toHaveValue('The Lost Compass')
  await expect(dialog.getByLabel('Title font')).toHaveValue('fredoka')
  await expect(dialog.getByLabel('Title size')).toHaveValue('36')
  await expect(dialog.getByLabel('Buttons', { exact: true })).toHaveValue(
    '#ffbb3c',
  )
  await click('Remove logo')
  await click('Save style')
  await expect(page.locator('.project-logo')).toHaveCount(0)
})

test('set chat rules, switch players, and restart with empty rooms', async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const form = page.locator('dialog')
  const close = () => page.getByTitle('Close dialog').click()
  const label = (name) =>
    page.locator('svg.overlay text').filter({ hasText: name })
  await page.goto('/#studio')
  await click('Try demo')
  await page.locator('.title').click()
  await click('Chat rooms')
  await click('New chat room')
  await form.getByLabel('Room name').fill('Announcements')
  await form.getByText('Access & schedule').click()
  await form.getByLabel('Who can send').selectOption('some')
  await form.getByLabel('Courier').check()
  await click('Save room')
  await expect(form.getByText('Announcements')).toBeVisible()
  await close()
  await click('Connect')
  await label('Garage').click()
  await label('Firehouse').click()
  await page
    .getByRole('combobox', { name: 'Action', exact: true })
    .selectOption('chat')
  await page.getByLabel('Chat direction').selectOption('forward')
  await page.getByLabel('Room name').fill('Radio')
  await page.getByLabel('Room rules').fill('Use nicknames.')
  await click('Save changes')
  await expect(page.locator('.groups')).toContainText('One-way chat')
  await page.reload()
  await click('Simulate')
  await expect(page.locator('.groups')).not.toContainText('One-way chat')
  const open = () => page.locator('.open-chat').click()
  await open()
  await expect(form.locator('.chat-info')).toContainText('Announcements')
  await page.getByLabel('Chat message').fill('Meet at noon.')
  await click('Send')
  await expect(form.locator('.chat-log')).toContainText('Meet at noon.')
  await close()
  const role = page.getByLabel('Test participant')
  await role.selectOption({ label: 'Agent' })
  await open()
  await expect(form.locator('.chat-log')).toContainText('Courier')
  await expect(form.getByText(/Read only/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(form).toHaveCount(0)
  await expect(role.locator('option:checked')).toHaveText('Agent')
  const box = await label('Firehouse').boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.locator('.groups')).toContainText('One-way chat')
  await open()
  await form
    .getByRole('combobox', { name: 'Room', exact: true })
    .selectOption({ label: 'Radio' })
  await expect(form.locator('.chat-info')).toContainText('Use nicknames.')
  await expect(form.getByText(/Messages come from Garage/)).toBeVisible()
  await close()
  await page.getByTitle('Restart').click()
  await open()
  await expect(form.locator('.chat-log')).toContainText('No messages yet.')
})

test('browse, relocate, name and edit an independent copy of a template', async ({
  page,
}) => {
  await page.goto('/#studio')
  await page.locator('.welcome').getByText('Templates').click()
  const cards = page.locator('.template-card')
  await expect(cards).toHaveCount(20)
  for (const topic of ['Games', 'Security', 'Marketing', 'Asset Tracking']) {
    await button(page, topic).click()
    await expect(cards).toHaveCount(5)
  }
  const search = page.getByRole('searchbox')
  await search.fill('cipher')
  await expect(cards).toHaveCount(0)
  await button(page, 'All').click()
  await expect(cards).toHaveCount(1)
  await cards.first().click()
  const form = page.locator('dialog')
  await form.getByLabel('Project name').fill('Puzzle in Berlin')
  await button(page, 'Change location').click()
  await form
    .getByLabel('Geofence to place here')
    .selectOption({ label: 'Decoder' })
  await form.getByLabel('Street address').fill('52.52, 13.405')
  await button(page, 'Search').click()
  await button(page, 'Move layout').click()
  await expect(form.getByText(/52\.52000/)).toBeVisible()
  await expect(form.getByLabel('Project name')).toHaveValue('Puzzle in Berlin')
  expect((await draft(page)).zones).toEqual([])
  await button(page, 'Use template').click()
  await expect(page.locator('.title')).toHaveText('Puzzle in Berlin')
  const original = await draft(page)
  expect(original.zones[1].points[0][1]).toBeCloseTo(52.52, 5)
  expect(
    original.people.every((a) => a.at[0] > 13 && a.at[0] < 14),
  ).toBeTruthy()
  await page.locator('.title').click()
  await button(page, 'Move project').click()
  await form.getByLabel('Street address').fill('-33.87,151.21')
  await button(page, 'Search').click()
  await button(page, 'Move layout').click()
  await expect(form).toHaveCount(0)
  const moved = await draft(page)
  expect(moved.people.every((a) => a.at[1] < -33)).toBeTruthy()
  expect(moved.rules).toEqual(original.rules)
  await page.getByTitle('Undo').first().click()
  expect(await draft(page)).toEqual(original)
  await page.getByTitle('Redo').first().click()
  await button(page, 'Archive').click()
  await page.getByLabel('Name', { exact: true }).fill('Depot')
  await button(page, 'Save changes').click()
  await page.reload()
  await expect(button(page, 'Depot')).toBeVisible()
  const changed = await draft(page)
  expect(changed.zones[0].points).toEqual(moved.zones[0].points)
  await page.locator('.project-actions').getByText('Templates').click()
  await page.getByRole('link', { name: 'Preview Cipher trail' }).click()
  await expect(form.getByText('Austin, Texas')).toBeVisible()
  await expect(form.locator('.template-zones')).toContainText('Archive')
  page.once('dialog', (d) => d.dismiss())
  await button(page, 'Use template').click()
  await expect(form).toBeVisible()
  expect(await draft(page)).toEqual(changed)
})

test('phone visitors can preview a template, change its time zone and save it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/#templates/lunch-drop')
  const dialog = page.locator('dialog')
  await expect(dialog.locator('polygon')).toHaveCount(2)
  await dialog.getByLabel('Schedule time zone').selectOption('UTC')
  await dialog.getByLabel('Project name').fill('Market day')
  await button(page, 'Use template').click()
  await expect(page.locator('.app')).toBeVisible()
  const p = await draft(page)
  expect(p.name).toEqual('Market day')
  expect(p.chats[0].visibility.schedule.zone).toBe('UTC')
  expect(p.zones[1].items[0].visibility.schedule.zone).toBe('UTC')
  expect(p.rules[0].visibility.schedule.zone).toBe('UTC')
  const download = page.waitForEvent('download')
  await page.getByTitle('Export JSON').click()
  expect((await download).suggestedFilename()).toBe('market-day.json')
})

test('each template has an on-demand walkthrough and Coffee passport opens its editable copy', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let requests = 0
  page.on('request', (r) => {
    if (r.url().includes('.mp4')) requests++
  })
  await page.goto('/#templates')
  const watch = page.getByRole('button', {
    name: 'Watch Coffee passport demo, 1 minute',
  })
  await expect(watch).toHaveCount(1)
  await expect(page.locator('.template-grid button')).toHaveCount(
    templates.length,
  )
  const galleries = await page
    .locator('.template-slot')
    .evaluateAll((cards) =>
      cards.map((card) => [
        card.querySelector('.template-card').hash,
        card.querySelector('button').getAttribute('aria-label'),
        new URL(card.querySelector('img').src).pathname.split('/').at(-1),
      ]),
    )
  expect(galleries).toEqual(
    templates.map((t) => [
      '#templates/' + t.slug,
      'Watch ' + t.title + ' demo, 1 minute',
      t.slug + '.jpg',
    ]),
  )
  await expect(
    page.locator('.template-slot').filter({ has: watch }),
  ).toContainText('Coffee passport')
  expect(requests).toBe(0)
  await button(page, 'Marketing').click()
  await watch.click()
  const video = page.locator('video')
  await expect(video).toBeVisible()
  await expect
    .poll(() => video.evaluate((v) => v.currentTime))
    .toBeGreaterThan(0)
  expect(await video.evaluate((v) => v.duration)).toBeCloseTo(60, 1)
  await button(page, 'Pause').click()
  await expect.poll(() => video.evaluate((v) => v.paused)).toBe(true)
  const slider = page.getByRole('slider', { name: 'Video position' })
  await slider.press('Home')
  await slider.press('ArrowRight')
  await expect
    .poll(() => video.evaluate((v) => v.currentTime))
    .toBeCloseTo(0.1, 1)
  await slider.press('End')
  await expect(
    page.getByRole('link', { name: 'Open Coffee passport' }),
  ).toBeVisible()
  await page.getByTitle('Close dialog').click()
  await expect(video).toHaveCount(0)
  await expect(button(page, 'Marketing')).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await watch.click()
  await page.getByRole('link', { name: 'Use template' }).click()
  await expect(page.locator('.template-preview')).toBeVisible()
  await expect(page.getByLabel('Project name')).toHaveValue(
    'Coffee passport copy',
  )
  expect((await draft(page)).zones).toEqual([])
})

test('direct video links keep the right film, description and project when switching stories', async ({
  page,
}) => {
  await page.goto('/#templates/split-signal/demo')
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', /split-signal\.mp4$/)
  await expect(page.getByText('Video description')).toBeVisible()
  await page.getByText('Video description').click()
  await expect(page.locator('#film-story')).toContainText('MOON')
  const previous = await video.elementHandle()
  await page.goto('/#templates/parcel-relay/demo')
  await expect(video).toHaveAttribute('src', /parcel-relay\.mp4$/)
  expect(await previous.evaluate((v) => v.hasAttribute('src'))).toBe(false)
  await expect(page.locator('#film-story')).toContainText('BOX-42')
  await expect
    .poll(() => video.evaluate((v) => v.currentTime), { timeout: 15000 })
    .toBeGreaterThan(0)
  await page.getByRole('link', { name: 'Use template' }).click()
  await expect(page.getByLabel('Project name')).toHaveValue('Parcel relay copy')
  await expect(video).toHaveCount(0)
  await expect(page.locator('.template-zones')).toContainText('Delivery')
  expect((await draft(page)).zones).toEqual([])
})
