import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { createNote, type NoteTag, type TansaDb } from '../../data'
import { isTypingTarget, tagLabels, tags } from './findings'

interface FindingComposerProps {
  db: TansaDb
  sessionId: string
  onSaved: () => void
}

const tagKeys: Record<string, NoteTag> = { Digit1: 'note', Digit2: 'bug', Digit3: 'issue' }

// The note input fixed at the bottom of the Session screen (spec R3) [TAN-24]. N focuses it
// from anywhere on the screen unless a key there would type text; Alt+1/2/3 picks Note,
// Bug or Issue. Enter saves, Shift+Enter adds a line. The tag stays selected after a save
// (owner's decision): Note is the tag when the screen opens.
export function FindingComposer({ db, sessionId, onSaved }: FindingComposerProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const tagName = useId()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // A ref, not state: two Enters in one frame both see the same state, but not the ref.
  const saving = useRef(false)
  const [text, setText] = useState('')
  const [tag, setTag] = useState<NoteTag>('note')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
      if (event.altKey) {
        // Matched on the physical key, so it works on any keyboard layout.
        const picked = event.shiftKey ? undefined : tagKeys[event.code]
        if (picked) {
          event.preventDefault()
          setTag(picked)
        }
        return
      }
      const target = event.target instanceof HTMLElement ? event.target : null
      if (event.key.toLowerCase() === 'n' && !isTypingTarget(target)) {
        // Without this, the n would be typed into the input it just focused.
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  async function save() {
    const trimmed = text.trim()
    if (trimmed === '' || saving.current) return
    saving.current = true
    try {
      await createNote(db, { sessionId, tag, text: trimmed })
    } catch (error: unknown) {
      console.error(error)
      setFailed(true)
      return
    } finally {
      saving.current = false
    }
    setFailed(false)
    setText('')
    inputRef.current?.focus()
    onSaved()
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter during IME composition confirms the composition, not the note.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    void save()
  }

  return (
    <form
      className="finding-composer"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label htmlFor={inputId} className="visually-hidden">
        {t('findings.label')}
      </label>
      <textarea
        ref={inputRef}
        id={inputId}
        className="finding-input"
        rows={2}
        value={text}
        placeholder={t('findings.placeholder')}
        aria-keyshortcuts="N"
        onChange={(event) => {
          setText(event.target.value)
        }}
        onKeyDown={onInputKeyDown}
      />
      <div className="finding-row">
        <fieldset className="finding-tags">
          <legend className="visually-hidden">{t('findings.type')}</legend>
          {tags.map((value, index) => (
            <label key={value} className={`finding-pill finding-pill-${value}`}>
              <input
                type="radio"
                className="finding-pill-input"
                name={tagName}
                value={value}
                checked={tag === value}
                aria-keyshortcuts={`Alt+${String(index + 1)}`}
                onChange={() => {
                  setTag(value)
                }}
              />
              {t(tagLabels[value])}
            </label>
          ))}
        </fieldset>
        <span className="finding-hint">
          <Trans i18nKey="findings.hint" components={[<kbd key="n" />, <kbd key="enter" />]} />
        </span>
        <button type="submit" className="finding-save" aria-label={t('findings.save')}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </div>
      {failed && (
        <p role="alert" className="finding-error">
          {t('findings.saveFailed')}
        </p>
      )}
    </form>
  )
}
