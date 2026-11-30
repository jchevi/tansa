import { useCallback, useEffect, useState } from 'react'
import { listNotes, type Note, type TansaDb } from '../../data'

interface Findings {
  notes: Note[]
  // The last read failed: the list on screen may be missing findings.
  failed: boolean
  reload: () => void
}

// The session's findings in createdAt order, read through src/data. reload() reads them
// again after a save. A failed read is reported, so an empty list is never mistaken for a
// session with no findings [TAN-24].
export function useFindings(db: TansaDb, sessionId: string): Findings {
  const [notes, setNotes] = useState<Note[]>([])
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => {
    setVersion((current) => current + 1)
  }, [])

  useEffect(() => {
    let active = true
    listNotes(db, sessionId).then(
      (stored) => {
        if (!active) return
        setNotes(stored)
        setFailed(false)
      },
      (error: unknown) => {
        console.error(error)
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [db, sessionId, version])

  return { notes, failed, reload }
}
