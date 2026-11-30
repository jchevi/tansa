import type { Note, NoteTag, TimeSegment } from '../../data'

export type FindingFilter = NoteTag | 'all'

export const tags: readonly NoteTag[] = ['note', 'bug', 'issue']

// SBTM terms, never translated: the keys hold the same word in every language.
export const tagLabels = { note: 'sbtm.note', bug: 'sbtm.bug', issue: 'sbtm.issue' } as const

// Session time at an instant: the running segments' time up to `at`, paused time left out.
// A finding's session-relative time is derived this way from its stored createdAt and the
// stored segments, so it needs no field of its own and a reload never changes it (spec R3;
// time is the sum of stored segments) [TAN-24]. Unlike elapsedMs, a segment that starts
// after `at` counts nothing, and a closed one counts only up to `at`.
export function elapsedAt(segments: readonly TimeSegment[], at: number): number {
  let total = 0
  for (const segment of segments) {
    if (segment.state !== 'running') continue
    const end = Math.min(segment.endedAt ?? at, at)
    total += Math.max(0, end - segment.startedAt)
  }
  return total
}

// Each Bug's number within its session, by time: the first Bug is 1. Derived, not stored;
// ties in createdAt keep the input order, which is listNotes' (createdAt, then id) [TAN-24].
export function bugNumbers(notes: readonly Note[]): Map<string, number> {
  const numbers = new Map<string, number>()
  const counts = new Map<string, number>()
  const byTime = [...notes].sort((a, b) => a.createdAt - b.createdAt)
  for (const note of byTime) {
    if (note.tag !== 'bug') continue
    const next = (counts.get(note.sessionId) ?? 0) + 1
    counts.set(note.sessionId, next)
    numbers.set(note.id, next)
  }
  return numbers
}

// Two digits as in BUG-01, more when needed.
export function formatBugNumber(value: number): string {
  return String(value).padStart(2, '0')
}

export function matchesFilter(note: Note, filter: FindingFilter): boolean {
  return filter === 'all' || note.tag === filter
}

interface KeyTarget {
  tagName?: string
  type?: string
  isContentEditable?: boolean
}

const NON_TEXT_INPUTS = new Set(['radio', 'checkbox', 'button', 'submit', 'reset'])

// True when a key pressed on this element types text, so the N shortcut must leave it
// alone. A radio, a button or the page body does not type: N there focuses the note input
// [TAN-24].
export function isTypingTarget(target: KeyTarget | null): boolean {
  if (!target) return false
  if (target.isContentEditable === true) return true
  const tag = target.tagName?.toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') return !NON_TEXT_INPUTS.has((target.type ?? 'text').toLowerCase())
  return false
}
