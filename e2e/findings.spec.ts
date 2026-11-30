import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { hexToRgb } from '../src/theme/contrast.ts'
import { parseColorTokens } from '../src/theme/read-tokens.ts'
import { readNotes } from './support/db.ts'
import {
  breakAdds,
  composer,
  filterGroup,
  filterPill,
  filterRadio,
  findings,
  findingsList,
  holdNotesWrites,
  noteInput,
  releaseNotesWrites,
  restoreAdds,
  saveButton,
  tagPill,
  tagRadio,
} from './support/findings.ts'
import { mainNavigation, sessionTimer } from './support/nav.ts'
import { seedSession, type SeedNote, type SeedSession } from './support/seed.ts'

// A fixed instant for the fake clock, paused, as in timer.spec.ts: Date.now() is T until a
// test moves it, so a saved finding's createdAt is exact. Tests that save more than once
// move the clock between saves, so each finding has its own createdAt and the list order
// and BUG numbers do not depend on how ties break [TAN-24].
const T = Date.UTC(2026, 9, 28, 10, 0, 0)
const MINUTE = 60_000
const SECOND = 1_000

const tokens = parseColorTokens(
  readFileSync(new URL('../src/theme/tokens.css', import.meta.url), 'utf8'),
)

// getComputedStyle reports colors as rgb(r, g, b), never as hex.
function computedRgb(token: string): string {
  const hex = tokens.get(token)
  if (!hex) throw new Error(`${token} is not defined in tokens.css`)
  const { r, g, b } = hexToRgb(hex)
  return `rgb(${String(r)}, ${String(g)}, ${String(b)})`
}

// A running session 12:30 in, with the given findings.
const running = (notes: SeedNote[] = [], overrides: Partial<SeedSession> = {}): SeedSession => ({
  status: 'running',
  explore: 'the cart and promo codes',
  createdAt: T - 12 * MINUTE - 30 * SECOND,
  segments: [{ state: 'running', startedAt: T - 12 * MINUTE - 30 * SECOND }],
  notes,
  ...overrides,
})

// The app creates the database on its first load, so seed after it, then reload on the
// paused fake clock.
async function openSession(page: Page, ...seeds: SeedSession[]) {
  await page.goto('/history')
  await expect(mainNavigation(page)).toBeVisible()
  for (const seed of seeds) await seedSession(page, seed)
  await page.clock.install({ time: T - MINUTE })
  await page.clock.pauseAt(T)
  await page.goto('/session')
  await expect(sessionTimer(page)).toBeVisible()
  await expect(noteInput(page)).toBeVisible()
}

const storedNotes = async (page: Page) =>
  (await readNotes(page)).sort((a, b) => a.createdAt - b.createdAt)

const storedTexts = async (page: Page) => (await storedNotes(page)).map((note) => note.text)

async function blurAll(page: Page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await expect(noteInput(page)).not.toBeFocused()
}

test.describe('Shortcut focuses the input', () => {
  test('@TAN-24 N focuses the note input when no field is focused, also from a filter', async ({
    page,
  }) => {
    // One finding, so the filter shows.
    await openSession(page, running([{ tag: 'note', text: 'Cart loads', createdAt: T - MINUTE }]))
    await blurAll(page)

    await page.keyboard.press('n')

    await expect(noteInput(page)).toBeFocused()
    await expect(noteInput(page)).toHaveValue('')

    await filterPill(page, 'Issue').click()
    await expect(filterRadio(page, 'Issue')).toBeFocused()
    await page.keyboard.press('n')

    await expect(noteInput(page)).toBeFocused()
    await expect(noteInput(page)).toHaveValue('')
  })
})

test.describe('Enter saves, Shift+Enter adds a line', () => {
  test('@TAN-24 Shift+Enter adds a line and Enter saves with both times', async ({ page }) => {
    await openSession(page, running())
    await noteInput(page).click()

    await page.keyboard.type('first')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('second')

    await expect(noteInput(page)).toHaveValue('first\nsecond')
    await expect.poll(() => readNotes(page)).toHaveLength(0)

    await page.keyboard.press('Enter')

    await expect.poll(() => readNotes(page)).toHaveLength(1)
    const [note] = await readNotes(page)
    expect(note?.text).toBe('first\nsecond')
    expect(note?.tag).toBe('note')
    expect(note?.createdAt).toBe(T)

    const time = findings(page).first().locator('time')
    await expect(time).toHaveText('+12:30')
    await expect(time).toHaveAttribute('datetime', new Date(T).toISOString())
    // innerText keeps the line break as shown; toHaveText would collapse it.
    await expect(findings(page).first().locator('.finding-text')).toHaveJSProperty(
      'innerText',
      'first\nsecond',
    )

    await expect(noteInput(page)).toHaveValue('')
    await expect(noteInput(page)).toBeFocused()
  })

  test('@TAN-24 the session-relative time leaves out paused time', async ({ page }) => {
    // 10 minutes running, 5 paused, 2:30 running: 12:30 of session time at T.
    await openSession(
      page,
      running([], {
        createdAt: T - 17 * MINUTE - 30 * SECOND,
        segments: [
          {
            state: 'running',
            startedAt: T - 17 * MINUTE - 30 * SECOND,
            endedAt: T - 7 * MINUTE - 30 * SECOND,
          },
          {
            state: 'paused',
            startedAt: T - 7 * MINUTE - 30 * SECOND,
            endedAt: T - 2 * MINUTE - 30 * SECOND,
          },
          { state: 'running', startedAt: T - 2 * MINUTE - 30 * SECOND },
        ],
      }),
    )

    await noteInput(page).fill('Coupon field accepts emoji')
    await noteInput(page).press('Enter')

    await expect(findings(page).first().locator('time')).toHaveText('+12:30')
  })
})

test.describe('Empty notes are not saved', () => {
  test('@TAN-24 a note with only spaces or line breaks is not saved', async ({ page }) => {
    await openSession(page, running())
    await noteInput(page).click()

    await page.keyboard.type('   ')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Shift+Enter')
    await page.keyboard.type('  ')
    await page.keyboard.press('Enter')

    // A real note afterwards proves the store was read after the writes, not too early.
    await noteInput(page).fill('real')
    await noteInput(page).press('Enter')
    await expect.poll(() => storedTexts(page)).toEqual(['real'])
    await expect(findings(page)).toHaveCount(1)
  })
})

test.describe('N does not steal typing', () => {
  test('@TAN-24 typing n in the note input types it and keeps focus', async ({ page }) => {
    await openSession(page, running())
    await noteInput(page).click()

    await page.keyboard.type('Note n')

    await expect(noteInput(page)).toHaveValue('Note n')
    await expect(noteInput(page)).toBeFocused()
  })
})

test.describe('Default tag', () => {
  test('@TAN-24 a new finding is tagged Note, and Note is selected again after a reload', async ({
    page,
  }) => {
    await openSession(page, running())
    await expect(tagRadio(page, 'Note')).toBeChecked()

    await noteInput(page).fill('Totals round to two decimals')
    await noteInput(page).press('Enter')

    await expect
      .poll(async () => (await storedNotes(page)).map((note) => note.tag))
      .toEqual(['note'])
    await expect(findings(page).first()).toContainText('Note')

    await tagPill(page, 'Bug').click()
    await expect(tagRadio(page, 'Bug')).toBeChecked()
    await page.reload()
    await expect(noteInput(page)).toBeVisible()

    await expect(tagRadio(page, 'Note')).toBeChecked()
  })

  test('@TAN-24 the selected tag stays after a save', async ({ page }) => {
    await openSession(page, running())
    await noteInput(page).click()
    await page.keyboard.press('Alt+2')

    await page.keyboard.type('Promo applied twice')
    await page.keyboard.press('Enter')
    await expect.poll(() => readNotes(page)).toHaveLength(1)
    await expect(tagRadio(page, 'Bug')).toBeChecked()

    await page.clock.runFor(SECOND)
    await page.keyboard.type('Total ignores the second code')
    await page.keyboard.press('Enter')

    await expect
      .poll(async () => (await storedNotes(page)).map((note) => note.tag))
      .toEqual(['bug', 'bug'])
  })
})

test.describe('Change the tag before saving', () => {
  test('@TAN-24 Alt+1, Alt+2, Alt+3 and a click change the tag', async ({ page }) => {
    await openSession(page, running())
    await noteInput(page).click()
    await page.keyboard.type('abc')

    await page.keyboard.press('Alt+2')

    await expect(noteInput(page)).toHaveValue('abc')
    await expect(noteInput(page)).toBeFocused()
    await expect(tagRadio(page, 'Bug')).toBeChecked()
    await page.keyboard.press('Enter')
    await expect.poll(() => readNotes(page)).toHaveLength(1)

    await page.clock.runFor(SECOND)
    await page.keyboard.press('Alt+1')
    await expect(tagRadio(page, 'Note')).toBeChecked()
    await tagPill(page, 'Bug').click()
    await noteInput(page).fill('clicked')
    await noteInput(page).press('Enter')
    await expect.poll(() => readNotes(page)).toHaveLength(2)

    await page.clock.runFor(SECOND)
    await page.keyboard.press('Alt+3')
    await page.keyboard.type('issue')
    await page.keyboard.press('Enter')
    await expect.poll(() => readNotes(page)).toHaveLength(3)

    await page.clock.runFor(SECOND)
    await page.keyboard.press('Alt+1')
    await page.keyboard.type('note')
    await page.keyboard.press('Enter')

    await expect
      .poll(async () => (await storedNotes(page)).map((note) => `${note.tag}:${note.text}`))
      .toEqual(['bug:abc', 'bug:clicked', 'issue:issue', 'note:note'])
  })
})

test.describe('Bugs are numbered per session', () => {
  test('@TAN-24 the second Bug of a session is BUG-02, whatever other sessions hold', async ({
    page,
  }) => {
    const ended: SeedSession = {
      status: 'debrief',
      explore: 'the wishlist',
      createdAt: T - 3 * 60 * MINUTE,
      segments: [
        { state: 'running', startedAt: T - 3 * 60 * MINUTE, endedAt: T - 2 * 60 * MINUTE },
      ],
      notes: [
        { tag: 'bug', text: 'Wishlist loses items', createdAt: T - 170 * MINUTE },
        { tag: 'bug', text: 'Wishlist count is wrong', createdAt: T - 160 * MINUTE },
      ],
    }
    await openSession(
      page,
      ended,
      running([
        { tag: 'bug', text: 'Second code replaces the first', createdAt: T - 6 * MINUTE },
        { tag: 'note', text: 'Expired code error is clear', createdAt: T - 3 * MINUTE },
      ]),
    )

    await noteInput(page).click()
    await page.keyboard.press('Alt+2')
    await page.keyboard.type('Total ignores a removed item')
    await page.keyboard.press('Enter')

    await expect(findings(page)).toHaveCount(3)
    await expect(findings(page).nth(0)).toContainText('BUG-01')
    await expect(findings(page).nth(1)).not.toContainText('BUG-')
    await expect(findings(page).nth(2)).toContainText('Total ignores a removed item')
    await expect(findings(page).nth(2)).toContainText('BUG-02')
  })
})

test.describe('Filter findings by tag', () => {
  const three: SeedNote[] = [
    { tag: 'note', text: 'WELCOME10 applies to the subtotal', createdAt: T - 9 * MINUTE },
    { tag: 'bug', text: 'Second code replaces the first', createdAt: T - 6 * MINUTE },
    { tag: 'issue', text: 'Are codes case-sensitive?', createdAt: T - 3 * MINUTE },
  ]

  test('@TAN-24 filtering by Issue lists only Issues', async ({ page }) => {
    await openSession(page, running(three))
    await expect(filterRadio(page, 'All')).toBeChecked()
    await expect(findings(page)).toHaveCount(3)

    await filterPill(page, 'Issue').click()

    await expect(findings(page)).toHaveCount(1)
    await expect(findings(page).first()).toContainText('Are codes case-sensitive?')

    // The filter stays as chosen after a save: the new Note is stored but not listed.
    await noteInput(page).fill('Cart badge updates')
    await noteInput(page).press('Enter')
    await expect.poll(() => readNotes(page)).toHaveLength(4)
    await expect(findings(page)).toHaveCount(1)

    await filterPill(page, 'All').click()
    await expect(findings(page)).toHaveCount(4)
  })

  test('@TAN-24 a filter with no match says so, and no findings means no filter', async ({
    page,
  }) => {
    await openSession(page, running())
    await expect(filterGroup(page)).toHaveCount(0)

    await noteInput(page).fill('Cart loads in 2 s')
    await noteInput(page).press('Enter')
    await expect(filterGroup(page)).toBeVisible()

    await filterPill(page, 'Bug').click()

    await expect(findings(page)).toHaveCount(0)
    await expect(page.getByText('No findings with this tag.', { exact: true })).toBeVisible()
  })

  test('@TAN-24 findings are listed by time, not by insertion order', async ({ page }) => {
    await openSession(
      page,
      running([
        { tag: 'note', text: 'third', createdAt: T - 1 * MINUTE },
        { tag: 'note', text: 'first', createdAt: T - 10 * MINUTE },
        { tag: 'note', text: 'second', createdAt: T - 5 * MINUTE },
      ]),
    )

    await expect(findingsList(page).locator('.finding-text')).toHaveText([
      'first',
      'second',
      'third',
    ])
  })
})

test.describe('Saving', () => {
  test('@TAN-24 a double Enter or a double click saves the finding once', async ({ page }) => {
    await openSession(page, running())

    await holdNotesWrites(page)
    await noteInput(page).fill('once by keyboard')
    await noteInput(page).press('Enter')
    await noteInput(page).press('Enter')
    await releaseNotesWrites(page)
    await expect.poll(() => storedTexts(page)).toEqual(['once by keyboard'])

    await page.clock.runFor(SECOND)
    await holdNotesWrites(page)
    await noteInput(page).fill('once by mouse')
    await saveButton(page).dblclick()
    await releaseNotesWrites(page)
    await expect.poll(() => storedTexts(page)).toEqual(['once by keyboard', 'once by mouse'])
  })

  test('@TAN-24 a failed save says so and keeps the text', async ({ page }) => {
    await openSession(page, running())
    await breakAdds(page)

    await noteInput(page).fill('Coupon stacking bug')
    await noteInput(page).press('Enter')

    await expect(page.getByRole('alert')).toHaveText('The finding could not be saved. Try again.')
    await expect(noteInput(page)).toHaveValue('Coupon stacking bug')

    await restoreAdds(page)
    await noteInput(page).press('Enter')

    await expect.poll(() => storedTexts(page)).toEqual(['Coupon stacking bug'])
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(noteInput(page)).toHaveValue('')
  })

  test('@TAN-24 text typed while a save runs is kept', async ({ page }) => {
    await openSession(page, running())
    await holdNotesWrites(page)

    await noteInput(page).fill('first')
    await noteInput(page).press('Enter')
    await noteInput(page).press('End')
    await page.keyboard.type(' next')
    await releaseNotesWrites(page)

    await expect.poll(() => storedTexts(page)).toEqual(['first'])
    await expect(noteInput(page)).toHaveValue('next')
  })

  test('@TAN-24 findings that cannot be read say so', async ({ page }) => {
    // Only reads of the notes store fail: the session and its time still load.
    await page.addInitScript(() => {
      const original = Object.getOwnPropertyDescriptor(IDBIndex.prototype, 'getAll')
      const read = original?.value as (this: IDBIndex, ...args: unknown[]) => IDBRequest
      Object.defineProperty(IDBIndex.prototype, 'getAll', {
        configurable: true,
        writable: true,
        value: function getAll(this: IDBIndex, ...args: unknown[]) {
          if (this.objectStore.name === 'notes') {
            throw new DOMException('The findings could not be read', 'UnknownError')
          }
          return read.apply(this, args)
        },
      })
    })
    await openSession(page, running([{ tag: 'note', text: 'Stored', createdAt: T - MINUTE }]))

    await expect(page.getByRole('alert')).toHaveText(
      'The findings could not be loaded. Reload the page to try again.',
    )
  })
})

test.describe('Holding N', () => {
  test('@TAN-24 holding N down does not type into the note input', async ({ page }) => {
    await openSession(page, running())
    await blurAll(page)

    // A second keydown of a key already down is sent with repeat set.
    await page.keyboard.down('n')
    await page.keyboard.down('n')
    await page.keyboard.down('n')
    await page.keyboard.up('n')

    await expect(noteInput(page)).toBeFocused()
    await expect(noteInput(page)).toHaveValue('')
  })
})

test.describe('Look and focus', () => {
  const three: SeedNote[] = [
    { tag: 'note', text: 'A note', createdAt: T - 9 * MINUTE },
    { tag: 'bug', text: 'A bug', createdAt: T - 6 * MINUTE },
    { tag: 'issue', text: 'An issue', createdAt: T - 3 * MINUTE },
  ]

  test('@TAN-24 selected tags and filters use the approved borders', async ({ page }) => {
    await openSession(page, running(three))
    await noteInput(page).click()

    for (const [key, name, token] of [
      ['Alt+1', 'Note', '--color-note'],
      ['Alt+2', 'Bug', '--color-bug'],
      ['Alt+3', 'Issue', '--color-issue-strong'],
    ] as const) {
      await page.keyboard.press(key)
      await expect(tagPill(page, name)).toHaveCSS('border-top-color', computedRgb(token))
      await expect(tagPill(page, name)).toHaveCSS('border-top-width', '2px')
    }
    await expect(composer(page)).toHaveCSS('border-top-color', computedRgb('--color-muted'))

    for (const [name, token] of [
      ['All', '--color-muted'],
      ['Note', '--color-note'],
      ['Bug', '--color-accent-strong'],
      ['Issue', '--color-issue-strong'],
    ] as const) {
      await filterPill(page, name).click()
      await expect(filterPill(page, name)).toHaveCSS('border-top-color', computedRgb(token))
      await expect(filterPill(page, name)).toHaveCSS('border-top-width', '2px')
    }
  })

  test('@TAN-24 a focused tag or filter shows the focus ring', async ({ page }) => {
    await openSession(page, running(three))
    await noteInput(page).focus()

    await page.keyboard.press('Tab')

    await expect(tagRadio(page, 'Note')).toBeFocused()
    await expect(tagPill(page, 'Note')).toHaveCSS('outline-style', 'solid')
    await expect(tagPill(page, 'Note')).toHaveCSS('outline-width', '2px')

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')

    await expect(filterRadio(page, 'All')).toBeFocused()
    await expect(filterPill(page, 'All')).toHaveCSS('outline-style', 'solid')
    await expect(filterPill(page, 'All')).toHaveCSS('outline-width', '2px')
    await expect(tagPill(page, 'Note')).toHaveCSS('outline-style', 'none')
  })
})
