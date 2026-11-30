import { describe, expect, it } from 'vitest'
import type { Note } from '../../data'
import { bugNumbers, formatBugNumber, isTypingTarget, matchesFilter } from './findings'

const note = (tag: Note['tag'], createdAt: number, sessionId = 's1'): Note => ({
  id: crypto.randomUUID(),
  sessionId,
  tag,
  text: `${tag} at ${String(createdAt)}`,
  createdAt,
  attachments: [],
})

describe('bugNumbers', () => {
  it('@TAN-24 numbers Bugs by time within each session, skipping other tags', () => {
    const first = note('bug', 1)
    const between = note('note', 2)
    const second = note('bug', 3)
    const otherSession = note('bug', 0, 's2')

    const numbers = bugNumbers([otherSession, first, between, second])

    expect(numbers.get(first.id)).toBe(1)
    expect(numbers.get(second.id)).toBe(2)
    expect(numbers.get(between.id)).toBeUndefined()
    expect(numbers.get(otherSession.id)).toBe(1)
  })

  it('@TAN-24 sorts by time, so the input order does not matter', () => {
    const early = note('bug', 1)
    const late = note('bug', 2)

    expect(bugNumbers([late, early]).get(early.id)).toBe(1)
  })
})

describe('formatBugNumber', () => {
  it.each([
    [1, '01'],
    [12, '12'],
    [100, '100'],
  ])('@TAN-24 pads %i to %s', (value, shown) => {
    expect(formatBugNumber(value)).toBe(shown)
  })
})

describe('matchesFilter', () => {
  it('@TAN-24 All matches every tag; a tag matches only itself', () => {
    expect(matchesFilter(note('bug', 1), 'all')).toBe(true)
    expect(matchesFilter(note('issue', 1), 'issue')).toBe(true)
    expect(matchesFilter(note('note', 1), 'issue')).toBe(false)
  })
})

describe('isTypingTarget', () => {
  it.each([
    ['a textarea', { tagName: 'TEXTAREA' }, true],
    ['a select', { tagName: 'SELECT' }, true],
    ['a text input', { tagName: 'INPUT', type: 'text' }, true],
    ['a search input', { tagName: 'INPUT', type: 'search' }, true],
    ['an editable element', { tagName: 'DIV', isContentEditable: true }, true],
    ['a radio', { tagName: 'INPUT', type: 'radio' }, false],
    ['a checkbox', { tagName: 'INPUT', type: 'checkbox' }, false],
    ['a button', { tagName: 'BUTTON' }, false],
    ['the body', { tagName: 'BODY' }, false],
    ['nothing', null, false],
  ])('@TAN-24 %s is a typing target: %s', (_kind, target, expected) => {
    expect(isTypingTarget(target)).toBe(expected)
  })
})
