import type { Page } from '@playwright/test'
import { DB_NAME } from '../../src/data/names.ts'

// Locators for the finding composer and the findings list on the Session screen [TAN-24].

export const noteInput = (page: Page) =>
  page.getByRole('textbox', { name: 'What did you see', exact: true })

export const tagGroup = (page: Page) => page.getByRole('group', { name: 'Type', exact: true })

export const tagRadio = (page: Page, name: 'Note' | 'Bug' | 'Issue') =>
  tagGroup(page).getByRole('radio', { name, exact: true })

// The pill is the label that wraps the transparent radio: it carries the border and ring.
export const tagPill = (page: Page, name: 'Note' | 'Bug' | 'Issue') =>
  tagGroup(page)
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })

export const filterGroup = (page: Page) => page.getByRole('group', { name: 'Show', exact: true })

export const filterRadio = (page: Page, name: 'All' | 'Note' | 'Bug' | 'Issue') =>
  filterGroup(page).getByRole('radio', { name, exact: true })

export const filterPill = (page: Page, name: 'All' | 'Note' | 'Bug' | 'Issue') =>
  filterGroup(page)
    .locator('label')
    .filter({ has: page.getByRole('radio', { name, exact: true }) })

export const saveButton = (page: Page) =>
  page.getByRole('button', { name: 'Save finding', exact: true })

export const findingsList = (page: Page) =>
  page.getByRole('list', { name: 'Findings', exact: true })

export const findings = (page: Page) => findingsList(page).getByRole('listitem')

export const composer = (page: Page) => page.locator('.finding-composer')

// Holds a readwrite transaction on the notes store from a second connection, so the app's
// next write waits behind it until releaseNotesWrites. The evaluate returns once the first
// get has succeeded, so the held transaction exists before the app's; the get chain keeps
// it alive (an idle transaction commits) [TAN-24].
export async function holdNotesWrites(page: Page): Promise<void> {
  await page.evaluate(async (dbName) => {
    const flags = window as unknown as { tansaRelease?: boolean }
    flags.tansaRelease = false
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(dbName)
      request.onsuccess = () => {
        resolve(request.result)
      }
      request.onerror = () => {
        reject(request.error ?? new Error('indexedDB.open failed'))
      }
    })
    const store = db.transaction('notes', 'readwrite').objectStore('notes')
    await new Promise<void>((resolve) => {
      const spin = (first: boolean) => {
        const request = store.get('held')
        request.onsuccess = () => {
          if (first) resolve()
          if (flags.tansaRelease === true) db.close()
          else spin(false)
        }
      }
      spin(true)
    })
  }, DB_NAME)
}

export async function releaseNotesWrites(page: Page): Promise<void> {
  await page.evaluate(() => {
    ;(window as unknown as { tansaRelease?: boolean }).tansaRelease = true
  })
}

// Makes every IndexedDB add throw, as a full disk or a broken store would. Call it after
// seeding: the seed helper adds records too [TAN-24].
// The original is kept as a property descriptor, so it is never pulled off its prototype.
export async function breakAdds(page: Page): Promise<void> {
  await page.evaluate(() => {
    const saved = window as unknown as { tansaAdd?: PropertyDescriptor }
    saved.tansaAdd = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'add')
    Object.defineProperty(IDBObjectStore.prototype, 'add', {
      configurable: true,
      writable: true,
      value: () => {
        throw new DOMException('The finding could not be stored', 'UnknownError')
      },
    })
  })
}

export async function restoreAdds(page: Page): Promise<void> {
  await page.evaluate(() => {
    const saved = window as unknown as { tansaAdd?: PropertyDescriptor }
    if (saved.tansaAdd) Object.defineProperty(IDBObjectStore.prototype, 'add', saved.tansaAdd)
  })
}
