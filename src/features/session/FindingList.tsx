import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Note, TimeSegment } from '../../data'
import { formatElapsed } from '../timer/elapsed'
import {
  bugNumbers,
  elapsedAt,
  formatBugNumber,
  matchesFilter,
  tagLabels,
  tags,
  type FindingFilter,
} from './findings'

interface FindingListProps {
  notes: readonly Note[]
  segments: readonly TimeSegment[]
}

const filters: readonly FindingFilter[] = ['all', ...tags]

// The session's findings in time order, with a filter by tag (spec R3) [TAN-24]. Each shows
// its session-relative time, derived from the stored segments, with the absolute time in
// the <time> element; a Bug also shows its number in the session. Nothing is shown before
// the first finding, so the filter never sits over an empty list.
export function FindingList({ notes, segments }: FindingListProps) {
  const { t } = useTranslation()
  const filterName = useId()
  const [filter, setFilter] = useState<FindingFilter>('all')
  if (notes.length === 0) return null

  const numbers = bugNumbers(notes)
  const shown = notes.filter((note) => matchesFilter(note, filter))

  return (
    <section className="findings">
      <fieldset className="finding-filter">
        <legend className="finding-filter-legend">{t('findings.show')}</legend>
        {filters.map((value) => (
          <label key={value} className={`finding-pill finding-pill-${value} finding-pill-on-page`}>
            <input
              type="radio"
              className="finding-pill-input"
              name={filterName}
              value={value}
              checked={filter === value}
              onChange={() => {
                setFilter(value)
              }}
            />
            {value === 'all' ? t('findings.all') : t(tagLabels[value])}
          </label>
        ))}
      </fieldset>
      {shown.length === 0 ? (
        <p className="finding-none">{t('findings.none')}</p>
      ) : (
        <ol aria-label={t('findings.list')} className="finding-list">
          {shown.map((note) => {
            const number = numbers.get(note.id)
            return (
              <li key={note.id} className="finding">
                <span className={`finding-tag finding-tag-${note.tag}`}>
                  {t(tagLabels[note.tag])}
                </span>
                <div className="finding-body">
                  <p
                    className={note.tag === 'bug' ? 'finding-text finding-bubble' : 'finding-text'}
                  >
                    {note.text}
                  </p>
                  <p className="finding-meta">
                    <time dateTime={new Date(note.createdAt).toISOString()}>
                      {t('findings.relativeTime', {
                        time: formatElapsed(elapsedAt(segments, note.createdAt)),
                      })}
                    </time>
                    {number !== undefined && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{t('findings.bugNumber', { number: formatBugNumber(number) })}</span>
                      </>
                    )}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
