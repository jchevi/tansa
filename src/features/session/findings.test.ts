import { describe, expect, it } from 'vitest'
import type { Note, TimeSegment } from '../../data'
import { elapsedAt } from '../timer/elapsed'
import { bugNumbers, formatBugNumber, isTypingTarget, matchesFilter } from './findings'

const MINUTE = 60_000

const segment = (
  state: TimeSegment['state'],
  startedAt: number,
  endedAt?: number,
): TimeSegment => ({
  id: crypto.randomUUID(),
  sessionId: 's1',
  state,
  startedAt,
  ...(endedAt === undefined ? {} : { endedAt }),
})

const note = (tag: Note['tag'], createdAt: number, sessionId = 's1'): Note => ({
  id: crypto.randomUUID(),
  sessionId,
  tag,
  text: `${tag} at ${String(createdAt)}`,
  createdAt,
  attachments: [],
})

describe('elapsedAt', () => {
  it('@TAN-24 counts running time up to the instant, leaving out paused time', () => {
    const segments = [
      segment('running', 0, 10 * MINUTE),
      segment('paused', 10 * MINUTE, 15 * MINUTE),
      segment('running', 15 * MINUTE),
    ]

    expect(elapsedAt(segments, 17.5 * MINUTE)).toBe(12.5 * MINUTE)
  })

  it('@TAN-24 ignores segments that start after the instant', () => {
    const segments = [segment('running', 0, 5 * MINUTE), segment('running', 8 * MINUTE)]

    expect(elapsedAt(segments, 3 * MINUTE)).toBe(3 * MINUTE)
    expect(elapsedAt(segments, 6 * MINUTE)).toBe(5 * MINUTE)
  })

  it('@TAN-24 counts a closed segment only up to the instant inside it', () => {
    expect(elapsedAt([segment('running', 0, 10 * MINUTE)], 4 * MINUTE)).toBe(4 * MINUTE)
  })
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
