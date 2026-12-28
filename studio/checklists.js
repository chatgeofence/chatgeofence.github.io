import { checkVisibility, visible } from './visibility.js'

export const maxRows = 50
export const validEntry = (label, quantity) =>
  typeof label === 'string' &&
  label.trim() &&
  label.length <= 100 &&
  Number.isInteger(quantity) &&
  quantity > 0 &&
  quantity <= 9999

export function validateList(list, project) {
  if (
    !list ||
    typeof list.title !== 'string' ||
    !list.title.trim() ||
    list.title.length > 64 ||
    !Array.isArray(list.rows) ||
    list.rows.length > maxRows
  )
    throw Error('Give the checklist a title and use up to 50 rows.')
  checkVisibility(list, project)
  const ids = new Set()
  for (const { id, label, quantity, onEntry } of list.rows) {
    if (
      typeof id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(id) ||
      ids.has(id) ||
      !validEntry(label, quantity)
    )
      throw Error('Give each row a name and a quantity from 1 to 9,999.')
    ids.add(id)
    if (onEntry !== '' && !project.people.some((p) => p.id === onEntry))
      throw Error('Select a participant for automatic check-in.')
    if (onEntry && list.audience?.length && !list.audience.includes(onEntry))
      throw Error(
        'An automatic check-in participant must be able to see the checklist.',
      )
  }
}

// Only the simulation copy keeps a working list. Every new run starts fresh.
export function startLists(project) {
  project.checklistState = Object.fromEntries(
    project.zones
      .filter((z) => z.checklist)
      .map((z) => [
        z.id,
        z.checklist.rows.map(({ id, label, quantity, onEntry }) => ({
          id,
          label,
          quantity,
          onEntry,
          checked: false,
          version: 0,
        })),
      ]),
  )
}
export function arrive(project, person, here, instant) {
  const open = project.zones.filter(
    (z) =>
      z.checklist &&
      here.includes(z.id) &&
      visible(z.checklist, project, person, instant),
  )
  for (const z of open) {
    if (person.openLists?.includes(z.id)) continue
    for (const r of project.checklistState[z.id]) {
      if (r.onEntry === person.id && !r.checked) {
        r.checked = true
        r.version++
      }
    }
  }
  person.openLists = open.map((z) => z.id)
}
export function previewLists(view, person) {
  return view.zones
    .filter((z) => z.checklist && person.openLists?.includes(z.id))
    .map((z) => ({
      zone: z.id,
      title: z.checklist.title,
      rows: view.checklistState[z.id].map(
        ({ id, label, quantity, checked, version, onEntry }) => ({
          id,
          label,
          quantity,
          checked,
          version,
          automatic: !!onEntry,
          participant: view.people.find((p) => p.id === onEntry)?.name,
        }),
      ),
    }))
}
export function changePreview(project, actor, zone, action) {
  const next = structuredClone(project)
  const person = next.people.find((p) => p.id === actor)
  if (!person?.openLists?.includes(zone))
    throw Error('Enter the geofence to edit this checklist.')
  const rows = next.checklistState[zone]
  if (action.kind === 'add') {
    if (rows.length >= maxRows || !validEntry(action.label, action.quantity))
      throw Error('Check the item name, quantity and row limit.')
    if (!rows.some((r) => r.id === action.id))
      rows.push({ ...action, onEntry: '', version: 0 })
  } else {
    const row = rows.find((r) => r.id === action.id)
    if (!row || row.version !== action.version)
      throw Error('This row changed. Check it and try again.')
    row.checked = action.checked
    row.version++
  }
  return next
}
